'use server'

import { randomUUID } from 'node:crypto'

import { revalidatePath } from 'next/cache'

import { Prisma } from '@prisma/client'
import { safeParse } from 'valibot'

import { i18n } from '@/configs/i18n'
import { getFinanceIncomeDictionary } from '@/data/dictionaries/financeIncome'
import { STATUS_GROUPS } from '@/data/systemStatuses'
import { authorizeAction } from '@/libs/actionAuthorization'
import { hasAgencyServices } from '@/libs/appMode'
import { getCompanySetupRecord } from '@/libs/companySetup'
import { deriveReceivableStatus, isOverdue } from '@/libs/financialStatuses'
import { cashAccountCode, postBalancedJournal } from '@/libs/generalLedger'
import { InvoiceSettlementError, settlementTransactionOptions, syncInvoiceSettlement } from '@/libs/invoiceSettlement'
import {
  COMMISSION_TRIGGERS,
  cancelUnpaidProjectCommissions,
  createEligibleCommissionDrafts
} from '@/libs/projectCommissions'
import { prisma } from '@/libs/prisma'
import { serializeData } from '@/libs/serialize'
import { createFinanceIncomeSchema, reverseFinanceIncomeSchema } from '@/schemas/financeIncome'
import { toUtcDateOnly } from '@/utils/contractDuration'
import { getDictionary } from '@/utils/getDictionary'
import {
  SYSTEM_BASE_CURRENCY,
  convertToBaseCurrency,
  normalizeToAfn,
  roundMoney,
  subtractMoney,
  sumBaseAtLockedRatesToUsd,
  toFiniteNumber
} from '@/utils/formatCurrency'
import { hasPermission } from '@/utils/rbac'

const READ_PERMISSIONS = [
  'finance_income:read',
  'finance_income_amounts:read',
  'finance_income_receipts:read',
  'finance_income_payment_details:read'
]

const FORM_PERMISSIONS = ['finance_income:read', 'finance_income:create', 'finance_income:update']
const CREATE_PERMISSIONS = ['finance_income:create']
const UPDATE_PERMISSIONS = ['finance_income:update']
const MARK_PAID_PERMISSIONS = ['finance_income:mark_paid']
const DELETE_PERMISSIONS = ['finance_income:delete']
const REVERSE_PERMISSIONS = ['finance_income:reverse']
const DEFAULT_PAGE_SIZE = 10
const MAX_PAGE_SIZE = 100
const STATUSES = new Set(STATUS_GROUPS.FINANCE_INCOME)
const DATE_ONLY_PATTERN = /^\d{4}-\d{2}-\d{2}$/

const optionSelect = {
  id: true,
  label: true,
  value: true,
  color_code: true,
  is_default: true
}

const staffSelect = {
  id: true,
  first_name: true,
  last_name: true,
  profile_image: true,
  email: true,
  position: true,
  user: { select: { image: true } }
}

const clientSelect = {
  id: true,
  company_name: true,
  primary_contact_name: true,
  email: true,
  phone: true,
  address: true
}

const projectSelect = {
  id: true,
  project_code: true,
  title: true,
  client_id: true,
  contract_id: true
}

const contractSelect = {
  id: true,
  contract_number: true,
  title: true,
  client_id: true,
  total_amount: true,
  currency: true,
  start_date: true,
  end_date: true
}

const invoiceSelect = {
  id: true,
  invoice_number: true,
  invoice_type: true,
  contract_id: true,
  client_id: true,
  amount: true,
  paid_amount: true,
  remaining_balance: true,
  currency: true,
  exchange_rate: true,
  issued_date: true,
  due_date: true
}

const incomeSelect = {
  id: true,
  receipt_voucher_number: true,
  invoice_id: true,
  payment_method_id: true,
  payment_date: true,
  notes: true,
  client_id: true,
  contract_id: true,
  project_id: true,
  received_by_id: true,
  status: true,
  name: true,
  income_type_id: true,
  total_amount: true,
  paid_amount: true,
  remind_amount: true,
  exchange_rate: true,
  remind_date: true,
  created_at: true,
  updated_at: true,
  amount_base: true,
  currency: true,
  reversal_of_id: true,
  reversal_reason: true,
  is_reversal: true,
  client: { select: clientSelect },
  project: { select: projectSelect },
  contract: { select: contractSelect },
  invoice: { select: invoiceSelect },
  received_by: { select: staffSelect },
  payment_method: { select: optionSelect },
  reversal: { select: { id: true, receipt_voucher_number: true, reversal_reason: true, payment_date: true } },
  reversal_of: { select: { id: true, receipt_voucher_number: true, payment_date: true } }
}

const normalizeLocale = locale => (i18n.locales.includes(locale) ? locale : i18n.defaultLocale)
const normalizeId = value => (typeof value === 'string' ? value.trim() : '')
const iso = value => value?.toISOString() || null
const numberString = (value, scale = 2) => (value == null ? null : toFiniteNumber(value).toFixed(scale))
const withFullName = staff => (staff ? { ...staff, full_name: `${staff.first_name} ${staff.last_name}`.trim() } : null)

const invoiceSettlementErrorMessage = (error, invoiceTranslations) =>
  error?.code === 'INVOICE_STATUS_IMMUTABLE' ? invoiceTranslations.messages.immutableStatus : error.message

const missingIncomeType = incomeTypeId => ({
  id: incomeTypeId || null,
  label: 'Uncategorized',
  value: 'UNCATEGORIZED',
  color_code: 'secondary',
  is_default: false
})

const normalizeIncome = (income, incomeTypesById = new Map()) =>
  serializeData({
    ...income,

    // A reversal is immutable accounting evidence. Prefer it over a legacy
    // stored status so the original receipt cannot still look paid.
    status: income.reversal && !income.is_reversal ? 'REVERSED' : income.status,
    income_type: incomeTypesById.get(income.income_type_id) || missingIncomeType(income.income_type_id),
    total_amount: numberString(income.total_amount),
    paid_amount: numberString(income.paid_amount),
    remind_amount: numberString(income.remind_amount),
    exchange_rate: numberString(income.exchange_rate, 4),
    fx_snapshot_at: iso(income.fx_snapshot_at),
    total_usd: numberString(convertToBaseCurrency(income.total_amount, income.currency, income.exchange_rate, 'USD')),
    amount_base: numberString(income.amount_base),
    remind_date: iso(income.remind_date),
    payment_date: iso(income.payment_date),
    created_at: iso(income.created_at),
    updated_at: iso(income.updated_at),
    contract: income.contract
      ? {
          ...income.contract,
          total_amount: numberString(income.contract.total_amount),
          start_date: iso(income.contract.start_date),
          end_date: iso(income.contract.end_date)
        }
      : null,
    invoice: income.invoice
      ? {
          ...income.invoice,
          amount: numberString(income.invoice.amount),
          paid_amount: numberString(income.invoice.paid_amount),
          remaining_balance: numberString(income.invoice.remaining_balance),
          exchange_rate: numberString(income.invoice.exchange_rate, 4),
          issued_date: iso(income.invoice.issued_date),
          due_date: iso(income.invoice.due_date)
        }
      : null,
    received_by: withFullName(income.received_by)
  })

const redactIncomeForViewer = (income, session) => {
  const normalized = { ...income }
  const canViewAmounts = hasPermission(session, 'finance:read') || hasPermission(session, 'finance_income_amounts:read')

  const canViewReceipts =
    hasPermission(session, 'finance:read') || hasPermission(session, 'finance_income_receipts:read')

  const canViewPaymentDetails =
    hasPermission(session, 'finance:read') || hasPermission(session, 'finance_income_payment_details:read')

  if (!canViewAmounts) {
    ;['total_amount', 'paid_amount', 'remind_amount', 'exchange_rate', 'total_usd', 'amount_base', 'currency'].forEach(
      key => (normalized[key] = null)
    )
    if (normalized.contract) normalized.contract = { ...normalized.contract, total_amount: null, currency: null }
    if (normalized.invoice)
      normalized.invoice = {
        ...normalized.invoice,
        amount: null,
        paid_amount: null,
        remaining_balance: null,
        currency: null,
        exchange_rate: null
      }
  }

  if (!canViewReceipts) {
    normalized.receipt_voucher_number = null
    normalized.reversal = null
    normalized.reversal_of = null
  }

  if (!canViewPaymentDetails) {
    normalized.payment_method = null
    normalized.payment_method_id = null
  }

  return normalized
}

const getContext = async (payload, permissions) => {
  const locale = normalizeLocale(payload?.locale)
  const [dictionary, authorization] = await Promise.all([getDictionary(locale), authorizeAction(permissions)])
  const translations = getFinanceIncomeDictionary(locale)
  const invoiceTranslations = dictionary.contractInvoices

  if (!authorization.authorized) {
    return {
      authorized: false,
      code: authorization.code,
      error:
        authorization.code === 'UNAUTHENTICATED'
          ? translations.messages.unauthenticated
          : translations.messages.forbidden,
      translations,
      invoiceTranslations
    }
  }

  return { authorized: true, session: authorization.session, translations, invoiceTranslations, locale }
}

const revalidateIncomePages = () => {
  revalidatePath('/[lang]/finance/income', 'page')
  revalidatePath('/[lang]/finance/incomes', 'page')
  revalidatePath('/[lang]/projects', 'page')
  revalidatePath('/[lang]/contracts/invoices', 'page')
}

const validationPayload = payload => ({
  name: payload?.name ?? '',
  client_id: payload?.client_id ?? '',
  project_id: payload?.project_id ?? '',
  contract_id: payload?.contract_id ?? '',
  invoice_id: payload?.invoice_id ?? '',
  income_type_id: payload?.income_type_id ?? '',
  total_amount: String(payload?.total_amount ?? ''),
  paid_amount: String(payload?.paid_amount ?? '0'),
  currency: payload?.currency ?? 'AFN',
  exchange_rate: String(payload?.exchange_rate ?? '65'),
  received_by_id: payload?.received_by_id ?? '',
  payment_method_id: payload?.payment_method_id ?? '',
  payment_date: payload?.payment_date ?? '',
  notes: payload?.notes ?? '',
  remind_date: payload?.remind_date ?? ''
})

const derivePaymentValues = (totalAmount, paidAmount) => {
  const remaining = Math.max(0, subtractMoney(totalAmount, paidAmount))
  const status = deriveReceivableStatus(totalAmount, paidAmount)

  return { remaining, status }
}

const voucherYear = date =>
  String((date || new Date()).getUTCFullYear())
    .slice(-2)
    .padStart(2, '0')

const voucherSuffix = () => randomUUID().replaceAll('-', '').slice(-8).toUpperCase()

const buildReceiptVoucherNumber = async (transaction = prisma) => {
  const prefix = `INC-${voucherYear()}-`

  const existing = await transaction.financeincome.findMany({
    where: { receipt_voucher_number: { startsWith: prefix } },
    select: { receipt_voucher_number: true }
  })

  const lastSequence = existing.reduce((highest, item) => {
    const suffix = item.receipt_voucher_number?.slice(prefix.length) || ''

    return /^\d+$/.test(suffix) ? Math.max(highest, Number.parseInt(suffix, 10)) : highest
  }, 0)

  return `${prefix}${String(lastSequence + 1).padStart(3, '0')}`
}

const buildRefundVoucherNumber = () => `RFD-${voucherYear()}-${voucherSuffix()}`

const parseFilterDate = value =>
  typeof value === 'string' && DATE_ONLY_PATTERN.test(value) ? toUtcDateOnly(value) : null

const postIncomeJournal = async (
  transaction,
  { income, paymentMethod, incomeType, actorUserId, sourceType = 'INCOME_COLLECTION', reversalOfJournalId = null }
) => {
  const amount = income.paid_amount.abs()
  const totalAmount = income.total_amount.abs()

  const amountBase = totalAmount.greaterThan(0)
    ? income.amount_base.abs().mul(amount).div(totalAmount).toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP)
    : income.amount_base.abs()

  const isRefund = income.is_reversal || income.paid_amount.lessThan(0)
  const revenueAccount = `REVENUE-${String(incomeType?.value || 'OPERATING').toUpperCase()}`

  return postBalancedJournal(transaction, {
    sourceType,
    sourceId: income.id,
    currency: income.currency,
    exchangeRate: income.exchange_rate,
    entryDate: income.payment_date,
    description: isRefund ? `Income refund: ${income.name}` : `Income collection: ${income.name}`,
    postedByUserId: actorUserId,
    reversalOfJournalId,
    lines: isRefund
      ? [
          {
            accountCode: revenueAccount,
            debitAmount: amount,
            debitBase: amountBase,
            description: `Income refund: ${income.name}`
          },
          {
            accountCode: cashAccountCode(paymentMethod),
            creditAmount: amount,
            creditBase: amountBase,
            description: `Refund via ${paymentMethod.label}`
          }
        ]
      : [
          {
            accountCode: cashAccountCode(paymentMethod),
            debitAmount: amount,
            debitBase: amountBase,
            description: `Collection via ${paymentMethod.label}`
          },
          {
            accountCode: revenueAccount,
            creditAmount: amount,
            creditBase: amountBase,
            description: `Income collection: ${income.name}`
          }
        ]
  })
}

const prepareIncomeData = async (values, translations, actorUserId, currentIncome = null) => {
  const ids = {
    client: normalizeId(values.client_id),
    project: normalizeId(values.project_id),
    contract: normalizeId(values.contract_id),
    invoice: normalizeId(values.invoice_id),
    receiver: normalizeId(values.received_by_id),
    paymentMethod: normalizeId(values.payment_method_id),
    incomeType: normalizeId(values.income_type_id)
  }

  const [client, selectedProject, contract, invoice, receiver, paymentMethod, incomeType] = await Promise.all([
    ids.client ? prisma.crmclient.findUnique({ where: { id: ids.client }, select: { id: true } }) : null,
    ids.project
      ? prisma.project.findUnique({
          where: { id: ids.project },
          select: {
            id: true,
            client_id: true,
            contract_id: true,
            contract: { select: { service_type_id: true } }
          }
        })
      : null,
    ids.contract
      ? prisma.contract.findUnique({
          where: { id: ids.contract },
          select: { id: true, client_id: true, service_type_id: true }
        })
      : null,
    ids.invoice
      ? prisma.contractinvoice.findUnique({
          where: { id: ids.invoice },
          select: {
            id: true,
            invoice_type: true,
            client_id: true,
            contract_id: true,
            amount: true,
            paid_amount: true,
            remaining_balance: true,
            currency: true,
            exchange_rate: true,
            issued_date: true,
            contract: { select: { service_type_id: true } },
            status: { select: { value: true } }
          }
        })
      : null,
    ids.receiver
      ? prisma.hrmstaff.findUnique({ where: { id: ids.receiver }, select: { id: true } })
      : prisma.hrmstaff.findFirst({
          where: { user_id: actorUserId, status: { not: 'TERMINATED' } },
          select: { id: true }
        }),
    ids.paymentMethod
      ? prisma.option.findFirst({
          where: { id: ids.paymentMethod, category: 'PAYMENT_METHOD', is_active: true },
          select: { id: true, label: true, value: true }
        })
      : null,
    prisma.option.findFirst({
      where: { id: ids.incomeType, category: 'INCOME_TYPE' },
      select: { id: true, value: true, is_active: true }
    })
  ])

  if (
    (ids.client && !client) ||
    (ids.project && !selectedProject) ||
    (ids.contract && !contract) ||
    (ids.invoice && !invoice) ||
    !receiver ||
    !incomeType ||
    !incomeType.is_active
  ) {
    return { success: false, error: translations.validation.invalidRelation }
  }

  if (
    !hasAgencyServices() &&
    (selectedProject?.contract?.service_type_id || contract?.service_type_id || invoice?.contract?.service_type_id)
  ) {
    return { success: false, error: translations.validation.invalidRelation }
  }

  if (invoice?.status.value === 'CANCELLED') {
    return { success: false, error: translations.validation.invalidRelation }
  }

  const project =
    invoice?.invoice_type === 'CONTRACT'
      ? selectedProject ||
        (await prisma.project.findFirst({
          where: { contract_id: invoice.contract_id, client_id: invoice.client_id },
          select: {
            id: true,
            client_id: true,
            contract_id: true,
            contract: { select: { service_type_id: true } }
          },
          orderBy: { created_at: 'desc' }
        }))
      : selectedProject

  // Contract invoices retain their project relationship. Direct invoices may
  // settle without either a contract or a project.
  if (invoice?.invoice_type === 'CONTRACT' && !project) {
    return { success: false, error: translations.validation.invoiceRelationsRequired }
  }

  const relatedClientIds = [ids.client, project?.client_id, contract?.client_id, invoice?.client_id].filter(Boolean)
  const uniqueClientIds = new Set(relatedClientIds)

  if (
    uniqueClientIds.size > 1 ||
    (invoice && ids.contract && invoice.contract_id !== ids.contract) ||
    (invoice && project && project.contract_id !== invoice.contract_id)
  ) {
    return { success: false, error: translations.validation.invalidRelation }
  }

  const enteredTotalAmount = toFiniteNumber(values.total_amount)

  const paidAmount = toFiniteNumber(values.paid_amount)
  const exchangeRate = toFiniteNumber(values.exchange_rate)

  // A payment method belongs to a cash movement. It is optional while an
  // income is still pending, but mandatory before any amount is collected.
  if (paidAmount > 0 && !paymentMethod) {
    return { success: false, error: translations.validation.invalidRelation }
  }

  if (paidAmount - enteredTotalAmount > 0.005) {
    return { success: false, error: translations.validation.paidExceedsTotal }
  }

  if (invoice && paidAmount - toFiniteNumber(invoice.remaining_balance) > 0.005) {
    return { success: false, error: translations.validation.paidExceedsInvoiceBalance }
  }

  // Each linked invoice collection is its own immutable receipt. This lets a
  // user collect an invoice in several payments while the invoice keeps the
  // overall remaining balance.
  const totalAmount = invoice ? paidAmount : enteredTotalAmount

  if (totalAmount <= 0 || exchangeRate <= 0 || paidAmount < 0 || paidAmount - totalAmount > 0.005) {
    return { success: false, error: translations.validation.positiveInvalid }
  }

  if (invoice && (paidAmount <= 0 || invoice.status.value === 'PAID')) {
    return { success: false, error: translations.validation.positiveInvalid }
  }

  // An invoice's balance is denominated in its own locked currency.  Recording
  // a linked receipt with a user-supplied currency/rate would otherwise make a
  // numeric payment settle the wrong amount of that invoice.
  const settledCurrency = currentIncome?.fx_snapshot_at
    ? currentIncome.currency
    : invoice
      ? invoice.currency
      : values.currency

  const paymentValues = derivePaymentValues(totalAmount, paidAmount)
  const isPosted = paidAmount > 0

  const settledExchangeRate = currentIncome?.fx_snapshot_at
    ? toFiniteNumber(currentIncome.exchange_rate)
    : invoice
      ? toFiniteNumber(invoice.exchange_rate)
      : exchangeRate

  const amountBase = normalizeToAfn(totalAmount, settledCurrency, settledExchangeRate)
  const reminderDate = paymentValues.remaining > 0.005 && values.remind_date ? toUtcDateOnly(values.remind_date) : null
  const paymentDate = toUtcDateOnly(values.payment_date)
  const today = toUtcDateOnly(new Date())

  if (
    (values.remind_date && paymentValues.remaining > 0.005 && !reminderDate) ||
    !paymentDate ||
    paymentDate > today ||
    (invoice && paymentDate < invoice.issued_date)
  ) {
    return { success: false, error: translations.validation.dateInvalid }
  }

  return {
    success: true,
    data: {
      name: values.name,
      client_id: relatedClientIds[0] || null,
      project_id: project?.id || null,
      contract_id: ids.contract || invoice?.contract_id || null,
      invoice_id: ids.invoice || null,
      received_by_id: receiver.id,
      payment_method_id: paymentMethod?.id || null,
      payment_date: paymentDate,
      notes: values.notes || null,
      income_type_id: ids.incomeType,
      total_amount: new Prisma.Decimal(totalAmount),
      paid_amount: new Prisma.Decimal(paidAmount),
      remind_amount: new Prisma.Decimal(paymentValues.remaining),
      status: paymentValues.status,
      currency: settledCurrency,
      exchange_rate: new Prisma.Decimal(settledExchangeRate),
      fx_snapshot_at: isPosted ? currentIncome?.fx_snapshot_at || new Date() : null,
      amount_base: new Prisma.Decimal(amountBase),
      remind_date: reminderDate
    }
  }
}

export const getFinanceIncomes = async (payload = {}) => {
  const context = await getContext(payload, READ_PERMISSIONS)

  if (!context.authorized) return { success: false, code: context.code, error: context.error }

  const page = Math.max(1, Number.parseInt(payload.page, 10) || 1)
  const limit = Math.min(MAX_PAGE_SIZE, Math.max(1, Number.parseInt(payload.limit, 10) || DEFAULT_PAGE_SIZE))
  const search = typeof payload.search === 'string' ? payload.search.trim() : ''
  const clientId = normalizeId(payload.clientId)
  const projectId = normalizeId(payload.projectId)
  const typeId = normalizeId(payload.typeId)
  const status = STATUSES.has(payload.status) ? payload.status : ''
  const recordKind = payload.recordKind === 'REFUNDS' ? 'REFUNDS' : 'INCOMES'
  const startDate = parseFilterDate(payload.startDate)
  const endDate = parseFilterDate(payload.endDate)

  if (
    (payload.startDate && !startDate) ||
    (payload.endDate && !endDate) ||
    (startDate && endDate && startDate > endDate)
  ) {
    return { success: false, code: 'INVALID_DATE_RANGE', error: context.translations.validation.dateRangeInvalid }
  }

  const where = {
    ...(!hasAgencyServices() && {
      AND: [
        { OR: [{ contract_id: null }, { contract: { is: { service_type_id: null } } }] },
        {
          OR: [
            { invoice_id: null },
            { invoice: { is: { OR: [{ contract_id: null }, { contract: { is: { service_type_id: null } } }] } } }
          ]
        },
        {
          OR: [
            { project_id: null },
            { project: { is: { OR: [{ contract_id: null }, { contract: { is: { service_type_id: null } } }] } } }
          ]
        }
      ]
    }),
    ...(clientId && { client_id: clientId }),
    ...(projectId && { project_id: projectId }),
    ...(typeId && { income_type_id: typeId }),
    ...(status && {
      ...(status === 'REVERSED'
        ? { OR: [{ status: 'REVERSED' }, { reversal: { isNot: null } }] }
        : status === 'PAID'
          ? { AND: [{ status: 'PAID' }, { reversal: { is: null } }] }
          : { status })
    }),
    is_reversal: recordKind === 'REFUNDS',
    ...((startDate || endDate) && {
      payment_date: {
        ...(startDate && { gte: startDate }),
        ...(endDate && { lte: endDate })
      }
    }),
    ...(search && {
      OR: [
        { name: { contains: search } },
        { receipt_voucher_number: { contains: search } },
        { client: { is: { company_name: { contains: search } } } },
        { project: { is: { title: { contains: search } } } }
      ]
    })
  }

  try {
    const [totalCount, incomes, summaryRows, incomeTypes] = await Promise.all([
      prisma.financeincome.count({ where }),
      prisma.financeincome.findMany({
        where,
        select: incomeSelect,
        orderBy: { created_at: 'desc' },
        skip: (page - 1) * limit,
        take: limit
      }),
      prisma.financeincome.findMany({
        where,
        select: {
          amount_base: true,
          paid_amount: true,
          remind_amount: true,
          currency: true,
          exchange_rate: true,
          remind_date: true,
          payment_date: true,
          status: true,
          reversal: { select: { id: true } }
        }
      }),
      prisma.option.findMany({
        where: { category: 'INCOME_TYPE' },
        select: optionSelect
      })
    ])

    const incomeTypesById = new Map(incomeTypes.map(incomeType => [incomeType.id, incomeType]))

    const baseCurrency = SYSTEM_BASE_CURRENCY
    const today = toUtcDateOnly(new Date())

    const summary =
      recordKind === 'REFUNDS'
        ? summaryRows.reduce(
            (totals, row) => {
              const refunded = Math.abs(toFiniteNumber(row.amount_base))

              totals.refundTotal += refunded

              if (
                row.payment_date &&
                row.payment_date >= new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), 1)) &&
                row.payment_date < new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth() + 1, 1))
              ) {
                totals.refundMonth += refunded
              }

              return totals
            },
            { refundTotal: 0, refundMonth: 0 }
          )
        : summaryRows.reduce(
            (totals, row) => {
              if (row.status === 'REVERSED' || row.reversal) return totals

              const paidBase = convertToBaseCurrency(row.paid_amount, row.currency, row.exchange_rate, baseCurrency)

              const remainingBase = convertToBaseCurrency(
                row.remind_amount,
                row.currency,
                row.exchange_rate,
                baseCurrency
              )

              totals.totalIncome += toFiniteNumber(row.amount_base)
              totals.totalCollected += paidBase
              totals.pendingReceivables += remainingBase

              if (isOverdue({ dueDate: row.remind_date, completed: row.status === 'PAID', today })) {
                totals.overdueReceivables += remainingBase
              }

              return totals
            },
            { totalIncome: 0, totalCollected: 0, pendingReceivables: 0, overdueReceivables: 0 }
          )

    Object.keys(summary).forEach(key => {
      summary[key] = roundMoney(summary[key])
    })

    if (recordKind === 'REFUNDS') {
      const monthStart = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), 1))
      const monthEnd = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth() + 1, 1))

      const currentMonthRows = summaryRows.filter(
        row => row.payment_date && row.payment_date >= monthStart && row.payment_date < monthEnd
      )

      summary.refundTotalUsd = Math.abs(sumBaseAtLockedRatesToUsd(summaryRows))
      summary.refundMonthUsd = Math.abs(sumBaseAtLockedRatesToUsd(currentMonthRows))
    } else {
      const activeRows = summaryRows.filter(row => row.status !== 'REVERSED' && !row.reversal)

      const sumFieldUsd = field =>
        roundMoney(
          activeRows.reduce(
            (total, row) => total + convertToBaseCurrency(row[field], row.currency, row.exchange_rate, 'USD'),
            0
          )
        )

      const overdueRows = activeRows.filter(row =>
        isOverdue({ dueDate: row.remind_date, completed: row.status === 'PAID', today })
      )

      summary.totalIncomeUsd = sumBaseAtLockedRatesToUsd(activeRows)
      summary.totalCollectedUsd = sumFieldUsd('paid_amount')
      summary.pendingReceivablesUsd = sumFieldUsd('remind_amount')
      summary.overdueReceivablesUsd = roundMoney(
        overdueRows.reduce(
          (total, row) => total + convertToBaseCurrency(row.remind_amount, row.currency, row.exchange_rate, 'USD'),
          0
        )
      )
    }

    const canViewAmounts =
      hasPermission(context.session, 'finance:read') || hasPermission(context.session, 'finance_income_amounts:read')

    const visibleSummary = canViewAmounts ? summary : Object.fromEntries(Object.keys(summary).map(key => [key, null]))

    return {
      success: true,
      data: {
        incomes: incomes.map(income =>
          redactIncomeForViewer(normalizeIncome(income, incomeTypesById), context.session)
        ),
        totalCount,
        page,
        baseCurrency: SYSTEM_BASE_CURRENCY,
        summary:
          recordKind === 'REFUNDS'
            ? {
                ...visibleSummary,
                refundCount: totalCount,
                refundAverage: canViewAmounts && totalCount ? roundMoney(summary.refundTotal / totalCount) : null,
                refundAverageUsd: canViewAmounts && totalCount ? roundMoney(summary.refundTotalUsd / totalCount) : null
              }
            : visibleSummary
      }
    }
  } catch (error) {
    if (process.env.NODE_ENV === 'development') {
      console.error('[financeIncome] Failed to load income records:', error)
    }

    return { success: false, code: 'INCOME_LOAD_FAILED', error: context.translations.messages.loadFailed }
  }
}

export const getFinanceIncomeFormOptions = async (payload = {}) => {
  const context = await getContext(payload, FORM_PERMISSIONS)

  if (!context.authorized) return { success: false, code: context.code, error: context.error }

  try {
    const [clients, projects, contracts, invoices, staff, incomeTypes, paymentMethods, setup, currentStaff] =
      await Promise.all([
        prisma.crmclient.findMany({ select: clientSelect, orderBy: { company_name: 'asc' }, take: 500 }),
        prisma.project.findMany({
          where: hasAgencyServices()
            ? undefined
            : { OR: [{ contract_id: null }, { contract: { is: { service_type_id: null } } }] },
          select: projectSelect,
          orderBy: { created_at: 'desc' },
          take: 500
        }),
        prisma.contract.findMany({
          where: hasAgencyServices() ? undefined : { service_type_id: null },
          select: contractSelect,
          orderBy: { created_at: 'desc' },
          take: 500
        }),
        prisma.contractinvoice.findMany({
          where: hasAgencyServices()
            ? undefined
            : { OR: [{ contract_id: null }, { contract: { is: { service_type_id: null } } }] },
          select: { ...invoiceSelect, payment_incomes: { select: { id: true }, orderBy: { created_at: 'desc' } } },
          orderBy: { created_at: 'desc' },
          take: 500
        }),
        prisma.hrmstaff.findMany({
          where: { status: { not: 'TERMINATED' } },
          select: staffSelect,
          orderBy: [{ first_name: 'asc' }, { last_name: 'asc' }],
          take: 500
        }),
        prisma.option.findMany({
          where: { category: 'INCOME_TYPE', is_active: true },
          select: optionSelect,
          orderBy: [{ sort_order: 'asc' }, { label: 'asc' }]
        }),
        prisma.option.findMany({
          where: { category: 'PAYMENT_METHOD', is_active: true },
          select: optionSelect,
          orderBy: [{ sort_order: 'asc' }, { label: 'asc' }]
        }),
        getCompanySetupRecord(),
        prisma.hrmstaff.findFirst({
          where: { user_id: context.session.user.id, status: { not: 'TERMINATED' } },
          select: { id: true }
        })
      ])

    return {
      success: true,
      data: {
        clients,
        projects,
        contracts: contracts.map(contract => ({
          ...contract,
          total_amount: numberString(contract.total_amount),
          start_date: iso(contract.start_date),
          end_date: iso(contract.end_date)
        })),
        invoices: invoices.map(invoice => ({
          ...invoice,
          project_id:
            invoice.invoice_type === 'CONTRACT'
              ? projects.find(project => project.contract_id === invoice.contract_id)?.id || null
              : null,
          amount: numberString(invoice.amount),
          paid_amount: numberString(invoice.paid_amount),
          remaining_balance: numberString(invoice.remaining_balance),
          payment_income: invoice.payment_incomes[0] || null,
          exchange_rate: numberString(invoice.exchange_rate, 4),
          issued_date: iso(invoice.issued_date),
          due_date: iso(invoice.due_date)
        })),
        staff: staff.map(withFullName),
        incomeTypes,
        paymentMethods,
        currentStaffId: currentStaff?.id || null,
        baseCurrency: SYSTEM_BASE_CURRENCY,
        exchangeRate: numberString(setup?.usd_afn_exchange_rate, 4) || '65.0000'
      }
    }
  } catch (error) {
    if (process.env.NODE_ENV === 'development') {
      console.error('[financeIncome] Failed to load income form options:', error)
    }

    return {
      success: false,
      code: 'INCOME_OPTIONS_LOAD_FAILED',
      error: context.translations.messages.optionsLoadFailed
    }
  }
}

export const getFinanceIncomeDetail = async (id, payload = {}) => {
  const context = await getContext(payload, READ_PERMISSIONS)

  if (!context.authorized) return { success: false, code: context.code, error: context.error }

  try {
    const incomeId = normalizeId(id)
    const income = await prisma.financeincome.findUnique({ where: { id: incomeId }, select: incomeSelect })

    if (!income) return { success: false, code: 'NOT_FOUND', error: context.translations.messages.notFound }

    const incomeType = income.income_type_id
      ? await prisma.option.findUnique({ where: { id: income.income_type_id }, select: optionSelect })
      : null

    return {
      success: true,
      data: redactIncomeForViewer(
        normalizeIncome(income, new Map(incomeType ? [[incomeType.id, incomeType]] : [])),
        context.session
      )
    }
  } catch {
    return { success: false, code: 'INCOME_DETAIL_LOAD_FAILED', error: context.translations.messages.detailLoadFailed }
  }
}

export const createFinanceIncome = async (payload = {}) => {
  const context = await getContext(payload, CREATE_PERMISSIONS)

  if (!context.authorized) return { success: false, code: context.code, error: context.error }

  const validation = safeParse(createFinanceIncomeSchema(context.translations.validation), validationPayload(payload))

  if (!validation.success) {
    return { success: false, code: 'VALIDATION_ERROR', error: validation.issues[0]?.message }
  }

  try {
    const prepared = await prepareIncomeData(validation.output, context.translations, context.session.user.id)

    if (!prepared.success) return { success: false, code: 'VALIDATION_ERROR', error: prepared.error }

    const created = await prisma.$transaction(async transaction => {
      const income = await transaction.financeincome.create({
        data: { ...prepared.data, receipt_voucher_number: await buildReceiptVoucherNumber(transaction) },
        select: {
          id: true,
          status: true,
          name: true,
          total_amount: true,
          paid_amount: true,
          amount_base: true,
          currency: true,
          exchange_rate: true,
          payment_date: true,
          project_id: true,
          is_reversal: true
        }
      })

      if (income.paid_amount.greaterThan(0)) {
        const [paymentMethod, incomeType] = await Promise.all([
          transaction.option.findUnique({
            where: { id: prepared.data.payment_method_id },
            select: { id: true, label: true, value: true }
          }),
          transaction.option.findUnique({ where: { id: prepared.data.income_type_id }, select: { value: true } })
        ])

        if (!paymentMethod || !incomeType) throw new Error('INCOME_LEDGER_OPTIONS_NOT_FOUND')
        await postIncomeJournal(transaction, {
          income,
          paymentMethod,
          incomeType,
          actorUserId: context.session.user.id
        })
      }

      const settlement = prepared.data.invoice_id
        ? await syncInvoiceSettlement(transaction, prepared.data.invoice_id)
        : null

      const commissionEffect =
        income.project_id && income.paid_amount.greaterThan(0)
          ? await createEligibleCommissionDrafts(transaction, {
              projectId: income.project_id,
              triggerType: COMMISSION_TRIGGERS.PAYMENT_COLLECTED,
              incomeId: income.id,
              eventDate: income.payment_date,
              actorUserId: context.session.user.id
            })
          : null

      await transaction.auditlog.create({
        data: {
          user_id: context.session.user.id,
          action: 'FINANCE_INCOME_CREATED',
          module: 'FINANCE',
          details: {
            incomeId: income.id,
            status: income.status,
            totalAmount: prepared.data.total_amount.toString(),
            invoiceId: prepared.data.invoice_id,
            invoiceStatus: settlement?.status.value || null,
            commissionEffect
          }
        }
      })

      return income
    }, settlementTransactionOptions)

    revalidateIncomePages()

    return { success: true, data: serializeData(created), message: context.translations.messages.created }
  } catch (error) {
    if (error instanceof InvoiceSettlementError) {
      return {
        success: false,
        code: error.code,
        error: invoiceSettlementErrorMessage(error, context.invoiceTranslations)
      }
    }

    return { success: false, code: 'INCOME_CREATE_FAILED', error: context.translations.messages.operationFailed }
  }
}

export const updateFinanceIncome = async (id, payload = {}) => {
  const context = await getContext(payload, UPDATE_PERMISSIONS)

  if (!context.authorized) return { success: false, code: context.code, error: context.error }

  const incomeId = normalizeId(id)
  const validation = safeParse(createFinanceIncomeSchema(context.translations.validation), validationPayload(payload))

  if (!incomeId || !validation.success) {
    return {
      success: false,
      code: 'VALIDATION_ERROR',
      error: validation.issues?.[0]?.message || context.translations.messages.notFound
    }
  }

  try {
    const current = await prisma.financeincome.findUnique({
      where: { id: incomeId },
      select: {
        id: true,
        status: true,
        invoice_id: true,
        total_amount: true,
        paid_amount: true,
        currency: true,
        exchange_rate: true,
        amount_base: true,
        fx_snapshot_at: true,
        is_reversal: true
      }
    })

    if (!current) return { success: false, code: 'NOT_FOUND', error: context.translations.messages.notFound }

    if (
      current.is_reversal ||
      toFiniteNumber(current.paid_amount) > 0.005 ||
      ['PAID', 'PARTIAL', 'REVERSED'].includes(current.status)
    ) {
      return { success: false, code: 'POSTED_INCOME_LOCKED', error: context.translations.messages.postedLocked }
    }

    const prepared = await prepareIncomeData(validation.output, context.translations, context.session.user.id, current)

    if (!prepared.success) return { success: false, code: 'VALIDATION_ERROR', error: prepared.error }
    if (
      !prepared.data.total_amount.equals(current.total_amount) ||
      prepared.data.currency !== current.currency ||
      !prepared.data.exchange_rate.equals(current.exchange_rate) ||
      !prepared.data.amount_base.equals(current.amount_base)
    )
      return { success: false, code: 'POSTED_INCOME_LOCKED', error: context.translations.messages.postedLocked }

    await prisma.$transaction(async transaction => {
      await transaction.financeincome.update({ where: { id: incomeId }, data: prepared.data })

      const affectedInvoices = new Set([current.invoice_id, prepared.data.invoice_id].filter(Boolean))

      for (const affectedInvoiceId of affectedInvoices) {
        await syncInvoiceSettlement(transaction, affectedInvoiceId)
      }

      await transaction.auditlog.create({
        data: {
          user_id: context.session.user.id,
          action: 'FINANCE_INCOME_UPDATED',
          module: 'FINANCE',
          details: { incomeId, previousStatus: current.status, status: prepared.data.status }
        }
      })
    }, settlementTransactionOptions)

    revalidateIncomePages()

    return { success: true, data: { id: incomeId }, message: context.translations.messages.updated }
  } catch (error) {
    if (error instanceof InvoiceSettlementError) {
      return {
        success: false,
        code: error.code,
        error: invoiceSettlementErrorMessage(error, context.invoiceTranslations)
      }
    }

    return { success: false, code: 'INCOME_UPDATE_FAILED', error: context.translations.messages.operationFailed }
  }
}

export const markFinanceIncomePaid = async (id, payload = {}) => {
  const context = await getContext(payload, MARK_PAID_PERMISSIONS)

  if (!context.authorized) return { success: false, code: context.code, error: context.error }

  const incomeId = normalizeId(id)
  const requestedPaymentMethodId = normalizeId(payload.payment_method_id)

  try {
    const income = await prisma.financeincome.findUnique({
      where: { id: incomeId },
      select: {
        id: true,
        name: true,
        invoice_id: true,
        total_amount: true,
        paid_amount: true,
        status: true,
        payment_date: true,
        client_id: true,
        contract_id: true,
        project_id: true,
        currency: true,
        exchange_rate: true,
        amount_base: true,
        payment_method_id: true,
        income_type: { select: { value: true } },
        fx_snapshot_at: true,
        is_reversal: true,
        invoice: {
          select: {
            id: true,
            invoice_type: true,
            client_id: true,
            contract_id: true,
            issued_date: true,
            status: { select: { value: true } }
          }
        }
      }
    })

    if (!income) return { success: false, code: 'NOT_FOUND', error: context.translations.messages.notFound }

    if (income.is_reversal) {
      return { success: false, code: 'POSTED_INCOME_LOCKED', error: context.translations.messages.postedLocked }
    }

    if (income.status === 'PAID' || toFiniteNumber(income.paid_amount) >= toFiniteNumber(income.total_amount) - 0.005) {
      return { success: true, message: context.translations.messages.markedPaid }
    }

    if (['PARTIAL', 'REVERSED'].includes(income.status)) {
      return { success: false, code: 'POSTED_INCOME_LOCKED', error: context.translations.messages.postedLocked }
    }

    const paymentDate = income.payment_date ? toUtcDateOnly(income.payment_date) : null
    const today = toUtcDateOnly(new Date())

    if (
      !paymentDate ||
      paymentDate > today ||
      (income.invoice &&
        (income.invoice.status.value === 'CANCELLED' ||
          paymentDate < income.invoice.issued_date ||
          income.client_id !== income.invoice.client_id ||
          (income.invoice.invoice_type === 'DIRECT'
            ? income.contract_id !== null
            : income.contract_id !== income.invoice.contract_id)))
    ) {
      return {
        success: false,
        code: 'INVALID_PAYMENT_RELATION',
        error: context.translations.validation.invalidRelation
      }
    }

    const executionTimestamp = new Date()

    const snapshotRate = income.exchange_rate
    const amountBase = income.amount_base

    await prisma.$transaction(async transaction => {
      await transaction.financeincome.update({
        where: { id: income.id },
        data: {
          paid_amount: income.total_amount,
          remind_amount: new Prisma.Decimal(0),
          status: 'PAID',
          fx_snapshot_at: executionTimestamp
        }
      })

      if (income.invoice_id) await syncInvoiceSettlement(transaction, income.invoice_id)

      const paymentMethodId = requestedPaymentMethodId || income.payment_method_id

      if (!paymentMethodId) throw new Error('PAYMENT_METHOD_REQUIRED')

      const paymentMethod = await transaction.option.findFirst({
        where: {
          id: paymentMethodId,
          category: 'PAYMENT_METHOD',
          is_active: true
        },
        select: { id: true, label: true, value: true }
      })

      if (!paymentMethod) throw new Error('PAYMENT_METHOD_REQUIRED')
      await transaction.financeincome.update({
        where: { id: income.id },
        data: { payment_method_id: paymentMethod.id }
      })
      await postIncomeJournal(transaction, {
        income: { ...income, paid_amount: income.total_amount, amount_base },
        paymentMethod,
        incomeType: income.income_type,
        actorUserId: context.session.user.id
      })

      const commissionEffect = income.project_id
        ? await createEligibleCommissionDrafts(transaction, {
            projectId: income.project_id,
            triggerType: COMMISSION_TRIGGERS.PAYMENT_COLLECTED,
            incomeId: income.id,
            eventDate: paymentDate,
            actorUserId: context.session.user.id
          })
        : null

      await transaction.auditlog.create({
        data: {
          user_id: context.session.user.id,
          action: 'FINANCE_INCOME_MARKED_PAID',
          module: 'FINANCE',
          details: {
            incomeId: income.id,
            previousStatus: income.status,
            previousPaidAmount: income.paid_amount.toString(),
            paidAmount: income.total_amount.toString(),
            amountBaseAfn: amountBase.toFixed(2),
            fxRate: snapshotRate.toFixed(4),
            fxSnapshotAt: executionTimestamp.toISOString(),
            commissionEffect
          }
        }
      })
    }, settlementTransactionOptions)

    revalidateIncomePages()

    return { success: true, message: context.translations.messages.markedPaid }
  } catch (error) {
    if (error instanceof InvoiceSettlementError) {
      return {
        success: false,
        code: error.code,
        error: invoiceSettlementErrorMessage(error, context.invoiceTranslations)
      }
    }

    if (error?.message === 'PAYMENT_METHOD_REQUIRED') {
      return { success: false, code: 'PAYMENT_METHOD_REQUIRED', error: context.translations.validation.invalidRelation }
    }

    return { success: false, code: 'INCOME_PAYMENT_FAILED', error: context.translations.messages.operationFailed }
  }
}

export const reverseFinanceIncome = async (id, payload = {}) => {
  const context = await getContext(payload, REVERSE_PERMISSIONS)

  if (!context.authorized) return { success: false, code: context.code, error: context.error }

  const incomeId = normalizeId(id)

  const validation = safeParse(reverseFinanceIncomeSchema(context.translations.validation), {
    reason: payload?.reason ?? ''
  })

  if (!incomeId || !validation.success) {
    return {
      success: false,
      code: 'VALIDATION_ERROR',
      error: validation.issues?.[0]?.message || context.translations.messages.notFound
    }
  }

  try {
    const reversed = await prisma.$transaction(async transaction => {
      const income = await transaction.financeincome.findUnique({
        where: { id: incomeId },
        select: {
          id: true,
          receipt_voucher_number: true,
          invoice_id: true,
          payment_method_id: true,
          client_id: true,
          contract_id: true,
          project_id: true,
          received_by_id: true,
          name: true,
          notes: true,
          income_type_id: true,
          total_amount: true,
          paid_amount: true,
          currency: true,
          exchange_rate: true,
          amount_base: true,
          status: true,
          is_reversal: true,
          reversal: { select: { id: true } }
        }
      })

      if (!income) throw new Error('NOT_FOUND')

      if (
        income.is_reversal ||
        income.reversal ||
        !['PAID', 'PARTIAL'].includes(income.status) ||
        toFiniteNumber(income.paid_amount) <= 0.005
      ) {
        throw new Error('NOT_REVERSIBLE')
      }

      const paidAmount = income.paid_amount
      const amountBase = income.amount_base

      const refundBase = income.total_amount.greaterThan(0)
        ? amountBase
            .abs()
            .mul(paidAmount.abs())
            .div(income.total_amount.abs())
            .toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP)
        : amountBase.abs()

      const paymentDate = toUtcDateOnly(new Date())

      const refund = await transaction.financeincome.create({
        data: {
          receipt_voucher_number: buildRefundVoucherNumber(),
          reversal_of_id: income.id,
          reversal_reason: validation.output.reason,
          is_reversal: true,
          invoice_id: income.invoice_id,
          payment_method_id: income.payment_method_id,
          payment_date: paymentDate,
          notes: income.notes,
          client_id: income.client_id,
          contract_id: income.contract_id,
          project_id: income.project_id,
          received_by_id: income.received_by_id,
          status: 'REVERSED',
          name: income.name,
          income_type_id: income.income_type_id,
          total_amount: paidAmount.negated(),
          paid_amount: paidAmount.negated(),
          remind_amount: new Prisma.Decimal(0),
          exchange_rate: income.exchange_rate,
          fx_snapshot_at: new Date(),
          amount_base: refundBase.negated(),
          currency: income.currency
        },
        select: {
          id: true,
          receipt_voucher_number: true,
          name: true,
          total_amount: true,
          paid_amount: true,
          amount_base: true,
          currency: true,
          exchange_rate: true,
          payment_date: true,
          is_reversal: true
        }
      })

      const [paymentMethod, incomeType, originalJournal] = await Promise.all([
        transaction.option.findFirst({
          where: { id: income.payment_method_id || undefined, category: 'PAYMENT_METHOD' },
          select: { id: true, label: true, value: true }
        }),
        transaction.option.findUnique({ where: { id: income.income_type_id }, select: { value: true } }),
        transaction.generalledgerjournal.findFirst({
          where: { source_type: { in: ['INCOME_COLLECTION', 'INVOICE_COLLECTION'] }, source_id: income.id },
          select: { id: true },
          orderBy: { created_at: 'desc' }
        })
      ])

      if (!paymentMethod || !incomeType) throw new Error('INCOME_LEDGER_OPTIONS_NOT_FOUND')
      await postIncomeJournal(transaction, {
        income: refund,
        paymentMethod,
        incomeType,
        actorUserId: context.session.user.id,
        sourceType: 'INCOME_REFUND',
        reversalOfJournalId: originalJournal?.id || null
      })
      await transaction.financeincome.update({ where: { id: income.id }, data: { status: 'REVERSED' } })

      const settlement = income.invoice_id
        ? await syncInvoiceSettlement(transaction, income.invoice_id, { allowReopen: true })
        : null

      const cancelledCommissions = income.project_id
        ? await cancelUnpaidProjectCommissions(transaction, {
            projectId: income.project_id,
            triggerType: COMMISSION_TRIGGERS.PAYMENT_COLLECTED,
            incomeId: income.id,
            reason: `Client payment reversed: ${validation.output.reason}`
          })
        : { count: 0 }

      await transaction.auditlog.create({
        data: {
          user_id: context.session.user.id,
          action: 'FINANCE_INCOME_REVERSED',
          module: 'FINANCE',
          details: {
            incomeId: income.id,
            reversalId: refund.id,
            receiptVoucherNumber: income.receipt_voucher_number,
            refundedAmount: paidAmount.toFixed(2),
            currency: income.currency,
            reason: validation.output.reason,
            invoiceId: income.invoice_id,
            invoiceStatus: settlement?.status.value || null,
            commissionsCancelled: cancelledCommissions.count
          }
        }
      })

      return refund
    }, settlementTransactionOptions)

    revalidateIncomePages()

    return { success: true, data: serializeData(reversed), message: context.translations.messages.reversed }
  } catch (error) {
    if (error instanceof InvoiceSettlementError) {
      return {
        success: false,
        code: error.code,
        error: invoiceSettlementErrorMessage(error, context.invoiceTranslations)
      }
    }

    if (error.message === 'NOT_FOUND')
      return { success: false, code: 'NOT_FOUND', error: context.translations.messages.notFound }

    if (error.message === 'NOT_REVERSIBLE') {
      return { success: false, code: 'NOT_REVERSIBLE', error: context.translations.messages.alreadyReversed }
    }

    return { success: false, code: 'INCOME_REVERSAL_FAILED', error: context.translations.messages.operationFailed }
  }
}

export const deleteFinanceIncome = async (id, payload = {}) => {
  const context = await getContext(payload, DELETE_PERMISSIONS)

  if (!context.authorized) return { success: false, code: context.code, error: context.error }

  const incomeId = normalizeId(id)

  try {
    const income = await prisma.financeincome.findUnique({
      where: { id: incomeId },
      select: {
        id: true,
        name: true,
        invoice_id: true,
        status: true,
        paid_amount: true,
        total_amount: true,
        currency: true,
        is_reversal: true
      }
    })

    if (!income) return { success: false, code: 'NOT_FOUND', error: context.translations.messages.notFound }

    if (
      income.is_reversal ||
      toFiniteNumber(income.paid_amount) > 0.005 ||
      ['PAID', 'PARTIAL', 'REVERSED'].includes(income.status)
    ) {
      return { success: false, code: 'ACCOUNTING_REVERSAL_REQUIRED', error: context.translations.messages.postedLocked }
    }

    await prisma.$transaction(async transaction => {
      await transaction.financeincome.delete({ where: { id: income.id } })

      const settlement = income.invoice_id ? await syncInvoiceSettlement(transaction, income.invoice_id) : null

      await transaction.auditlog.create({
        data: {
          user_id: context.session.user.id,
          action: 'FINANCE_INCOME_DELETED',
          module: 'FINANCE',
          details: {
            incomeId: income.id,
            name: income.name,
            invoiceId: income.invoice_id,
            totalAmount: income.total_amount.toString(),
            currency: income.currency,
            revertedInvoiceStatus: settlement?.status.value || null,
            remainingBalance: settlement?.remaining_balance.toString() || null
          }
        }
      })
    }, settlementTransactionOptions)

    revalidateIncomePages()

    return { success: true, message: context.translations.messages.deleted }
  } catch {
    return { success: false, code: 'INCOME_DELETE_FAILED', error: context.translations.messages.operationFailed }
  }
}
