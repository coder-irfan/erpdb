'use server'

import { randomUUID } from 'node:crypto'

import { revalidatePath } from 'next/cache'

import { Prisma } from '@prisma/client'
import sanitizeHtml from 'sanitize-html'
import { safeParse } from 'valibot'

import { i18n } from '@/configs/i18n'
import { STATUS_GROUPS, SYSTEM_STATUS_VALUES } from '@/data/systemStatuses'
import { authorizeAction } from '@/libs/actionAuthorization'
import { hasAgencyServices } from '@/libs/appMode'
import { getCompanySetupRecord } from '@/libs/companySetup'
import { cashAccountCode, postBalancedJournal } from '@/libs/generalLedger'
import { InvoiceSettlementError, settlementTransactionOptions, syncInvoiceSettlement } from '@/libs/invoiceSettlement'
import { prisma } from '@/libs/prisma'
import { serializeData } from '@/libs/serialize'
import { nextSequentialNumber, withSequentialNumberRetry } from '@/libs/sequentialNumbers'
import { resolveInvoicePaymentSystemOptions } from '@/libs/systemOptions'
import { createInvoiceSchema, recordInvoicePaymentSchema } from '@/schemas/invoices'
import { toUtcDateOnly } from '@/utils/contractDuration'
import {
  SYSTEM_BASE_CURRENCY,
  convertToBaseCurrency,
  roundMoney,
  effectiveAfnExchangeRate,
  normalizeToAfn,
  sumBaseAtLockedRatesToUsd,
  toFiniteNumber
} from '@/utils/formatCurrency'
import { getDictionary } from '@/utils/getDictionary'
import { hasAnyPermission } from '@/utils/rbac'

const READ_PERMISSIONS = ['contracts_invoice:read']
const FORM_PERMISSIONS = ['contracts_invoice:read', 'contracts_invoice:create', 'contracts_invoice:update']
const CREATE_PERMISSIONS = ['contracts_invoice:create']
const UPDATE_PERMISSIONS = ['contracts_invoice:update']
const STATUS_PERMISSIONS = ['contracts_invoice:change_status']
const DELETE_PERMISSIONS = ['contracts_invoice:delete']
const PAYMENT_PERMISSIONS = ['contracts_invoice:record_payment']
const QUICK_CLIENT_PERMISSIONS = ['crm_client:create']
const DEFAULT_PAGE_SIZE = 10
const MAX_PAGE_SIZE = 100
const OUTSTANDING_STATUSES = STATUS_GROUPS.OUTSTANDING_INVOICE
const SYSTEM_SETTLEMENT_STATUSES = STATUS_GROUPS.SETTLED_INVOICE
const INVOICE_STATUS_VALUES = SYSTEM_STATUS_VALUES.INVOICE_STATUS
const MONEY_TOLERANCE = 0.005
const INVOICE_TYPES = new Set(['CONTRACT', 'DIRECT'])

const normalizeLocale = locale => (i18n.locales.includes(locale) ? locale : i18n.defaultLocale)
const normalizeId = value => (typeof value === 'string' ? value.trim() : '')
const cleanText = value => sanitizeHtml(value || '', { allowedTags: [], allowedAttributes: {} }).trim()

const hasPostedSettlement = invoice =>
  Boolean(invoice.payment_incomes?.length) ||
  toFiniteNumber(invoice.paid_amount) > MONEY_TOLERANCE ||
  (invoice.status?.value !== 'CANCELLED' &&
    toFiniteNumber(invoice.remaining_balance) < toFiniteNumber(invoice.amount) - MONEY_TOLERANCE) ||
  SYSTEM_SETTLEMENT_STATUSES.includes(invoice.status?.value)

const getContext = async (payload, permissions) => {
  const locale = normalizeLocale(payload?.locale)
  const [authorization, dictionary] = await Promise.all([authorizeAction(permissions), getDictionary(locale)])
  const translations = dictionary.contractInvoices

  if (!authorization.authorized) {
    return {
      authorized: false,
      code: authorization.code,
      error:
        authorization.code === 'UNAUTHENTICATED'
          ? translations.messages.unauthenticated
          : translations.messages.forbidden,
      translations
    }
  }

  return { authorized: true, session: authorization.session, locale, translations }
}

const invoiceSelect = {
  id: true,
  contract_id: true,
  client_id: true,
  invoice_type: true,
  invoice_number: true,
  amount: true,
  currency: true,
  exchange_rate: true,
  amount_base: true,
  paid_amount: true,
  remaining_balance: true,
  due_date: true,
  status_id: true,
  issued_date: true,
  created_at: true,
  updated_at: true,
  contract: {
    select: {
      id: true,
      contract_number: true,
      title: true,
      total_amount: true,
      currency: true,
      exchange_rate: true,
      amount_base: true,
      service_type_id: true,
      contract_type: { select: { id: true, label: true, value: true } }
    }
  },
  client: {
    select: {
      id: true,
      company_name: true,
      primary_contact_name: true,
      email: true,
      phone: true,
      address: true,
      tax_id: true
    }
  },
  status: { select: { id: true, label: true, value: true, color_code: true } },
  items: {
    select: {
      id: true,
      description: true,
      quantity: true,
      unit_price: true,
      total_amount: true,
      sort_order: true
    },
    orderBy: [{ sort_order: 'asc' }, { created_at: 'asc' }]
  },
  payment_incomes: {
    select: {
      id: true,
      created_at: true,
      payment_date: true,
      payment_method_id: true,
      notes: true,
      total_amount: true,
      paid_amount: true,
      currency: true,
      exchange_rate: true,
      amount_base: true,
      fx_snapshot_at: true,
      payment_method: { select: { id: true, label: true, value: true } }
    },
    orderBy: { created_at: 'desc' }
  }
}

const isHiddenAgencyInvoice = invoice => !hasAgencyServices() && Boolean(invoice?.contract?.service_type_id)

const normalizePaymentDate = (paymentDate, legacyDate, fallbackDate) => {
  if (paymentDate) return paymentDate.toISOString()

  if (legacyDate) {
    const parsed = new Date(`${legacyDate}T00:00:00.000Z`)

    if (!Number.isNaN(parsed.getTime())) return parsed.toISOString()
  }

  return fallbackDate.toISOString()
}

const normalizeInvoice = invoice => {
  const today = toUtcDateOnly(new Date())
  const isOverdue = invoice.due_date < today && !['PAID', 'CANCELLED'].includes(invoice.status.value)

  return serializeData({
    ...invoice,
    amount: invoice.amount.toFixed(2),
    exchange_rate: invoice.exchange_rate.toFixed(4),
    amount_base: invoice.amount_base.toFixed(2),
    paid_amount: invoice.paid_amount.toFixed(2),
    remaining_balance: invoice.remaining_balance.toFixed(2),
    issued_date: invoice.issued_date.toISOString(),
    due_date: invoice.due_date.toISOString(),
    created_at: invoice.created_at.toISOString(),
    updated_at: invoice.updated_at.toISOString(),
    is_overdue: isOverdue,
    contract: invoice.contract
      ? {
          ...invoice.contract,
          total_amount: invoice.contract.total_amount.toFixed(2),
          exchange_rate: invoice.contract.exchange_rate.toFixed(4),
          amount_base: invoice.contract.amount_base.toFixed(2)
        }
      : null,
    items: invoice.items.map(item => ({
      ...item,
      quantity: item.quantity.toFixed(2),
      unit_price: item.unit_price.toFixed(2),
      total_amount: item.total_amount.toFixed(2)
    })),
    payment_incomes: invoice.payment_incomes.map(payment => {
      return {
        ...payment,
        total_amount: payment.total_amount.toFixed(2),
        paid_amount: payment.paid_amount.toFixed(2),
        exchange_rate: payment.exchange_rate.toFixed(4),
        amount_base: payment.amount_base.toFixed(2),
        fx_snapshot_at: payment.fx_snapshot_at?.toISOString() || null,
        payment_date: normalizePaymentDate(payment.payment_date, null, payment.created_at),
        notes: payment.notes || null,
        payment_method: payment.payment_method,
        created_at: payment.created_at.toISOString()
      }
    }),
    payment_income: invoice.payment_incomes[0]
      ? {
          ...invoice.payment_incomes[0],
          total_amount: invoice.payment_incomes[0].total_amount.toFixed(2),
          paid_amount: invoice.payment_incomes[0].paid_amount.toFixed(2),
          payment_date: invoice.payment_incomes[0].payment_date?.toISOString() || null,
          created_at: invoice.payment_incomes[0].created_at.toISOString()
        }
      : null
  })
}

const revalidateInvoices = () => {
  revalidatePath('/[lang]/contracts/invoices', 'page')
  revalidatePath('/[lang]/contract/invoices', 'page')
  revalidatePath('/[lang]/contracts', 'page')
  revalidatePath('/[lang]/crm/clients', 'page')
  revalidatePath('/[lang]/finance/incomes', 'page')
}

const getInvoiceStatuses = () =>
  prisma.option.findMany({
    where: { category: 'INVOICE_STATUS', value: { in: INVOICE_STATUS_VALUES }, is_active: true },
    select: { id: true, label: true, value: true, is_default: true, color_code: true },
    orderBy: [{ sort_order: 'asc' }, { label: 'asc' }]
  })

const validationPayload = payload => ({
  invoice_type: INVOICE_TYPES.has(payload?.invoice_type) ? payload.invoice_type : 'CONTRACT',
  contract_id: payload?.contract_id ?? '',
  client_id: payload?.client_id ?? '',
  amount: String(payload?.amount ?? ''),
  currency: payload?.currency,
  exchange_rate: String(payload?.exchange_rate ?? ''),
  issued_date: payload?.issued_date,
  due_date: payload?.due_date,
  status_id: payload?.status_id,
  items: Array.isArray(payload?.items)
    ? payload.items.map(item => ({
        description: item?.description ?? '',
        quantity: String(item?.quantity ?? ''),
        unit_price: String(item?.unit_price ?? '')
      }))
    : [],
  new_client: payload?.new_client
    ? {
        company_name: payload.new_client.company_name ?? '',
        primary_contact_name: payload.new_client.primary_contact_name ?? payload.new_client.contact_person ?? '',
        email: payload.new_client.email ?? '',
        phone: payload.new_client.phone ?? '',
        address: payload.new_client.address ?? '',
        country_id: payload.new_client.country_id ?? '',
        tax_number: payload.new_client.tax_number ?? payload.new_client.tax_id ?? '',
        account_manager_id: payload.new_client.account_manager_id ?? '',
        status: 'ACTIVE',
        notes: payload.new_client.notes ?? ''
      }
    : undefined
})

const prepareInvoiceData = async (values, translations, currentInvoice = null) => {
  const isDirect = values.invoice_type === 'DIRECT'
  const existingClientId = normalizeId(values.client_id)
  const newClient = values.new_client || null

  const [contract, client, manager, country, status] = await Promise.all([
    !isDirect
      ? prisma.contract.findUnique({
          where: { id: values.contract_id },
          select: {
            id: true,
            client_id: true,
            service_type_id: true,
            total_amount: true,
            currency: true,
            exchange_rate: true,
            status: { select: { value: true } }
          }
        })
      : null,
    isDirect && existingClientId
      ? prisma.crmclient.findUnique({ where: { id: existingClientId }, select: { id: true, status: true } })
      : null,
    isDirect && newClient?.account_manager_id
      ? prisma.hrmstaff.findFirst({
          where: { id: newClient.account_manager_id, status: 'ACTIVE' },
          select: { id: true }
        })
      : null,
    isDirect && newClient?.country_id
      ? prisma.option.findFirst({
          where: { id: newClient.country_id, category: 'COUNTRY', is_active: true },
          select: { id: true }
        })
      : null,
    prisma.option.findFirst({
      where: {
        id: values.status_id,
        category: 'INVOICE_STATUS',
        value: { in: INVOICE_STATUS_VALUES },
        ...(currentInvoice?.status_id === values.status_id ? {} : { is_active: true })
      },
      select: { id: true, value: true }
    })
  ])

  if (!isDirect && (!contract || contract.client_id !== values.client_id)) {
    return { success: false, error: translations.validation.invalidContract }
  }

  if (!isDirect && !hasAgencyServices() && contract.service_type_id) {
    return { success: false, error: translations.validation.invalidContract }
  }

  if (!isDirect && contract.status.value !== 'ACTIVE' && currentInvoice?.contract_id !== contract.id) {
    return { success: false, error: translations.validation.contractInactive }
  }

  if (isDirect && (normalizeId(values.contract_id) || Boolean(existingClientId) === Boolean(newClient))) {
    return { success: false, error: translations.validation.invalidClient || translations.validation.required }
  }

  if (
    isDirect &&
    ((!newClient && (!client || (client.status !== 'ACTIVE' && currentInvoice?.client_id !== client.id))) ||
      (newClient && newClient.status !== 'ACTIVE') ||
      (newClient?.account_manager_id && !manager) ||
      (newClient?.country_id && !country))
  ) {
    return { success: false, error: translations.validation.invalidClient || translations.validation.required }
  }

  if (!status) return { success: false, error: translations.validation.invalidStatus }

  if (SYSTEM_SETTLEMENT_STATUSES.includes(status.value) && currentInvoice?.status_id !== status.id) {
    return { success: false, error: translations.validation.paidViaPaymentOnly }
  }

  const preserveCurrentFinancials = !isDirect && currentInvoice && hasPostedSettlement(currentInvoice)

  const currency = isDirect ? values.currency : preserveCurrentFinancials ? currentInvoice.currency : contract.currency

  const exchangeRate = isDirect
    ? toFiniteNumber(values.exchange_rate)
    : preserveCurrentFinancials
      ? toFiniteNumber(currentInvoice.exchange_rate)
      : toFiniteNumber(contract.exchange_rate)

  const issuedDate = toUtcDateOnly(values.issued_date)
  const dueDate = toUtcDateOnly(values.due_date)

  const items = isDirect
    ? values.items.map((item, sortOrder) => {
        const quantity = new Prisma.Decimal(item.quantity)
        const unitPrice = new Prisma.Decimal(item.unit_price)

        return {
          description: cleanText(item.description),
          quantity,
          unit_price: unitPrice,
          total_amount: quantity.mul(unitPrice).toDecimalPlaces(2),
          sort_order: sortOrder
        }
      })
    : []

  const amount = isDirect
    ? items.reduce((total, item) => total.add(item.total_amount), new Prisma.Decimal(0))
    : preserveCurrentFinancials
      ? currentInvoice.amount
      : contract.total_amount

  if (
    amount.lte(0) ||
    exchangeRate <= 0 ||
    items.some(item => !item.description || item.quantity.lte(0) || item.unit_price.lte(0) || item.total_amount.lte(0))
  ) {
    return { success: false, error: translations.validation.amountInvalid }
  }

  if (!issuedDate || !dueDate || dueDate < issuedDate)
    return { success: false, error: translations.validation.dateRangeInvalid }

  const amountBase = convertToBaseCurrency(amount.toNumber(), currency, exchangeRate, SYSTEM_BASE_CURRENCY)

  return {
    success: true,
    statusValue: status.value,
    items,
    newClient,
    data: {
      invoice_type: values.invoice_type,
      contract_id: contract?.id || null,
      client_id: contract?.client_id || client?.id || null,
      amount,
      currency,
      exchange_rate: new Prisma.Decimal(exchangeRate),
      amount_base: new Prisma.Decimal(amountBase),
      issued_date: issuedDate,
      due_date: dueDate,
      status_id: status.id
    }
  }
}

const createQuickClient = async (transaction, values, actorUserId) => {
  let client

  try {
    client = await transaction.crmclient.create({
      data: {
        company_name: cleanText(values.company_name),
        primary_contact_name: cleanText(values.primary_contact_name),
        email: values.email.toLowerCase(),
        phone: cleanText(values.phone),
        address: cleanText(values.address) || null,
        country_id: values.country_id || null,
        tax_id: cleanText(values.tax_number) || null,
        account_manager_id: values.account_manager_id || null,
        status: values.status,
        notes: cleanText(values.notes) || null
      },
      select: { id: true }
    })
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      const duplicateError = new Error('QUICK_CLIENT_EMAIL_EXISTS')

      duplicateError.code = 'QUICK_CLIENT_EMAIL_EXISTS'
      throw duplicateError
    }

    throw error
  }

  await transaction.auditlog.create({
    data: {
      user_id: actorUserId,
      action: 'CRM_CLIENT_CREATED',
      module: 'CRM',
      details: { clientId: client.id, source: 'DIRECT_INVOICE_QUICK_ADD' }
    }
  })

  return client
}

const assertNoMonthlyContractInvoice = async (transaction, data, excludeId = null) => {
  if (data.invoice_type !== 'CONTRACT') return

  const periodStart = new Date(Date.UTC(data.issued_date.getUTCFullYear(), data.issued_date.getUTCMonth(), 1))
  const periodEnd = new Date(Date.UTC(periodStart.getUTCFullYear(), periodStart.getUTCMonth() + 1, 1))

  const existingInvoice = await transaction.contractinvoice.findFirst({
    where: {
      ...(excludeId ? { id: { not: excludeId } } : {}),
      contract_id: data.contract_id,
      issued_date: { gte: periodStart, lt: periodEnd },
      status: { is: { value: { not: 'CANCELLED' } } }
    },
    select: { id: true }
  })

  if (existingInvoice) {
    const duplicateError = new Error('ACTIVE_CONTRACT_INVOICE_EXISTS')

    duplicateError.code = 'ACTIVE_CONTRACT_INVOICE_EXISTS'
    throw duplicateError
  }
}

export const getInvoices = async (payload = {}) => {
  const context = await getContext(payload, READ_PERMISSIONS)

  if (!context.authorized) return { success: false, code: context.code, error: context.error }

  const requestedPage = Number.parseInt(payload.page, 10)
  const includeSummary = payload.includeSummary === true
  const requestedLimit = Number.parseInt(payload.limit, 10)
  const page = Number.isFinite(requestedPage) && requestedPage > 0 ? requestedPage : 1

  const limit =
    Number.isFinite(requestedLimit) && requestedLimit > 0 ? Math.min(requestedLimit, MAX_PAGE_SIZE) : DEFAULT_PAGE_SIZE

  const search = typeof payload.search === 'string' ? payload.search.trim() : ''
  const statusId = normalizeId(payload.statusId)
  const clientId = normalizeId(payload.clientId)
  const contractId = normalizeId(payload.contractId)
  const invoiceType = INVOICE_TYPES.has(payload.invoiceType) ? payload.invoiceType : ''
  const fromDate = payload.fromDate ? toUtcDateOnly(payload.fromDate) : null
  const toDate = payload.toDate ? toUtcDateOnly(payload.toDate) : null
  const today = toUtcDateOnly(new Date())

  if (toDate) toDate.setUTCDate(toDate.getUTCDate() + 1)

  const where = {
    AND: [
      !hasAgencyServices() && {
        OR: [{ contract_id: null }, { contract: { is: { service_type_id: null } } }]
      },
      statusId && { status_id: statusId },
      invoiceType && { invoice_type: invoiceType },
      clientId && { client_id: clientId },
      contractId && { contract_id: contractId },
      fromDate || toDate
        ? { due_date: { ...(fromDate ? { gte: fromDate } : {}), ...(toDate ? { lt: toDate } : {}) } }
        : null,
      search
        ? {
            OR: [
              { invoice_number: { contains: search } },
              { contract: { is: { contract_number: { contains: search } } } },
              { items: { some: { description: { contains: search } } } },
              { client: { is: { company_name: { contains: search } } } }
            ]
          }
        : null
    ].filter(Boolean)
  }

  const summaryTypeWhere = {
    ...(invoiceType ? { invoice_type: invoiceType } : {}),
    ...(!hasAgencyServices() && {
      OR: [{ contract_id: null }, { contract: { is: { service_type_id: null } } }]
    })
  }

  const overdueWhere = {
    ...summaryTypeWhere,
    due_date: { lt: today },
    status: { is: { value: { notIn: ['PAID', 'CANCELLED'] } } }
  }

  const outstandingWhere = {
    ...summaryTypeWhere,
    status: { is: { value: { in: OUTSTANDING_STATUSES } } }
  }

  try {
    const [totalCount, invoices, statuses] = await prisma.$transaction([
      prisma.contractinvoice.count({ where }),
      prisma.contractinvoice.findMany({
        where,
        select: invoiceSelect,
        orderBy: { created_at: 'desc' },
        skip: (page - 1) * limit,
        take: limit
      }),
      prisma.option.findMany({
        where: { category: 'INVOICE_STATUS', value: { in: INVOICE_STATUS_VALUES }, is_active: true },
        select: { id: true, label: true, value: true, color_code: true },
        orderBy: [{ sort_order: 'asc' }, { label: 'asc' }]
      })
    ])

    const baseCurrency = SYSTEM_BASE_CURRENCY

    const sumRemainingBase = rows =>
      rows.reduce(
        (sum, row) => sum + convertToBaseCurrency(row.remaining_balance, row.currency, row.exchange_rate, baseCurrency),
        0
      )

    const sumRemainingUsd = rows =>
      roundMoney(
        rows.reduce(
          (sum, row) => sum + convertToBaseCurrency(row.remaining_balance, row.currency, row.exchange_rate, 'USD'),
          0
        )
      )

    let summary

    if (includeSummary) {
      const [totalInvoiced, paid, overdue, outstanding, invoicedRows, paidRows] = await prisma.$transaction([
        prisma.contractinvoice.aggregate({
          where: { ...summaryTypeWhere, status: { is: { value: { not: 'CANCELLED' } } } },
          _sum: { amount_base: true }
        }),
        prisma.financeincome.aggregate({
          where: {
            invoice_id: { not: null },
            status: { in: ['PAID', 'PARTIAL', 'REVERSED'] },
            invoice: {
              is: {
                ...summaryTypeWhere,
                status: { is: { value: { not: 'CANCELLED' } } }
              }
            }
          },
          _sum: { amount_base: true }
        }),
        prisma.contractinvoice.findMany({
          where: overdueWhere,
          select: { remaining_balance: true, currency: true, exchange_rate: true }
        }),
        prisma.contractinvoice.findMany({
          where: outstandingWhere,
          select: { remaining_balance: true, currency: true, exchange_rate: true }
        }),
        prisma.contractinvoice.findMany({
          where: { ...summaryTypeWhere, status: { is: { value: { not: 'CANCELLED' } } } },
          select: { amount_base: true, exchange_rate: true }
        }),
        prisma.financeincome.findMany({
          where: {
            invoice_id: { not: null },
            status: { in: ['PAID', 'PARTIAL', 'REVERSED'] },
            invoice: {
              is: {
                ...summaryTypeWhere,
                status: { is: { value: { not: 'CANCELLED' } } }
              }
            }
          },
          select: { amount_base: true, exchange_rate: true }
        })
      ])

      summary = {
        totalInvoiced: roundMoney(totalInvoiced._sum.amount_base),
        totalInvoicedUsd: sumBaseAtLockedRatesToUsd(invoicedRows),
        paidRevenue: roundMoney(paid._sum.amount_base),
        paidRevenueUsd: sumBaseAtLockedRatesToUsd(paidRows),
        overdueCount: overdue.length,
        overdueAmount: roundMoney(sumRemainingBase(overdue)),
        overdueAmountUsd: sumRemainingUsd(overdue),
        outstandingBalance: roundMoney(sumRemainingBase(outstanding)),
        outstandingBalanceUsd: sumRemainingUsd(outstanding)
      }
    }

    return {
      success: true,
      data: {
        invoices: invoices.map(normalizeInvoice),
        totalCount,
        page,
        totalPages: Math.max(1, Math.ceil(totalCount / limit)),
        baseCurrency: SYSTEM_BASE_CURRENCY,
        statuses,
        ...(summary && { summary })
      }
    }
  } catch {
    return { success: false, code: 'INVOICES_LOAD_FAILED', error: context.translations.messages.loadFailed }
  }
}

export const getInvoiceFormOptions = async (payload = {}) => {
  const context = await getContext(payload, FORM_PERMISSIONS)

  if (!context.authorized) return { success: false, code: context.code, error: context.error }

  try {
    const [contracts, clients, statuses, paymentMethods, durationOptions, setup] = await Promise.all([
      prisma.contract.findMany({
        where: {
          client_id: { not: null },
          status: { is: { value: 'ACTIVE' } },
          end_date: { gt: toUtcDateOnly(new Date()) },
          ...(!hasAgencyServices() && { service_type_id: null })
        },
        select: {
          id: true,
          contract_number: true,
          title: true,
          client_id: true,
          total_amount: true,
          currency: true,
          exchange_rate: true,
          client: { select: { id: true, company_name: true, primary_contact_name: true, email: true } }
        },
        orderBy: { contract_number: 'desc' },
        take: 500
      }),
      prisma.crmclient.findMany({
        where: { status: 'ACTIVE' },
        select: { id: true, company_name: true, primary_contact_name: true, email: true, phone: true },
        orderBy: [{ company_name: 'asc' }, { primary_contact_name: 'asc' }],
        take: 500
      }),
      getInvoiceStatuses(),
      prisma.option.findMany({
        where: { category: 'PAYMENT_METHOD', is_active: true },
        select: { id: true, label: true, value: true, is_default: true },
        orderBy: [{ sort_order: 'asc' }, { label: 'asc' }]
      }),
      prisma.option.findMany({
        where: { category: 'CONTRACT_DURATION', is_active: true },
        select: { id: true, label: true, value: true, description: true, duration_amount: true, duration_unit: true },
        orderBy: [{ sort_order: 'asc' }, { label: 'asc' }]
      }),
      getCompanySetupRecord()
    ])

    return {
      success: true,
      data: {
        contracts: contracts.map(contract => ({
          ...contract,
          total_amount: contract.total_amount.toFixed(2),
          exchange_rate: contract.exchange_rate.toFixed(4)
        })),
        clients: clients.map(client => ({ ...client, contact_person: client.primary_contact_name })),
        statuses,
        paymentMethods,
        durationOptions,
        baseCurrency: SYSTEM_BASE_CURRENCY,
        exchangeRate: setup.usd_afn_exchange_rate || '65.0000'
      }
    }
  } catch {
    return { success: false, code: 'OPTIONS_LOAD_FAILED', error: context.translations.messages.optionsLoadFailed }
  }
}

export const getInvoiceDetail = async (id, payload = {}) => {
  const context = await getContext(payload, READ_PERMISSIONS)

  if (!context.authorized) return { success: false, code: context.code, error: context.error }
  const invoiceId = normalizeId(id)

  if (!invoiceId) return { success: false, code: 'NOT_FOUND', error: context.translations.messages.notFound }

  try {
    const invoice = await prisma.contractinvoice.findUnique({ where: { id: invoiceId }, select: invoiceSelect })

    if (!invoice || isHiddenAgencyInvoice(invoice)) {
      return { success: false, code: 'NOT_FOUND', error: context.translations.messages.notFound }
    }

    return { success: true, data: normalizeInvoice(invoice) }
  } catch {
    return { success: false, code: 'DETAIL_LOAD_FAILED', error: context.translations.messages.loadFailed }
  }
}

export const getPaymentReceiptData = async (id, payload = {}) => {
  const context = await getContext(payload, READ_PERMISSIONS)

  if (!context.authorized) return { success: false, code: context.code, error: context.error }
  const paymentId = normalizeId(id)

  if (!paymentId) return { success: false, code: 'NOT_FOUND', error: context.translations.messages.notFound }

  try {
    const payment = await prisma.financeincome.findFirst({
      where: { id: paymentId, invoice_id: { not: null } },
      select: {
        id: true,
        receipt_voucher_number: true,
        payment_date: true,
        created_at: true,
        paid_amount: true,
        total_amount: true,
        currency: true,
        exchange_rate: true,
        amount_base: true,
        notes: true,
        payment_method: { select: { id: true, label: true, value: true } },
        invoice: { select: invoiceSelect }
      }
    })

    if (!payment?.invoice || isHiddenAgencyInvoice(payment.invoice)) {
      return { success: false, code: 'NOT_FOUND', error: context.translations.messages.notFound }
    }

    const [setup, legalClauses] = await Promise.all([
      getCompanySetupRecord(),
      prisma.option.findMany({
        where: { category: 'CONTRACT_CLAUSE', is_active: true },
        select: { id: true, label: true, description: true, sort_order: true },
        orderBy: [{ sort_order: 'asc' }, { label: 'asc' }]
      })
    ])

    const normalizedInvoice = normalizeInvoice(payment.invoice)

    return {
      success: true,
      data: {
        invoice: normalizedInvoice,
        payment: {
          id: payment.id,
          receipt_number: payment.receipt_voucher_number || payment.id,
          transaction_reference: payment.receipt_voucher_number || payment.id,
          payment_date: normalizePaymentDate(payment.payment_date, null, payment.created_at),
          paid_amount: payment.paid_amount.toFixed(2),
          total_amount: payment.total_amount.toFixed(2),
          currency: payment.currency,
          exchange_rate: payment.exchange_rate.toFixed(4),
          amount_base: payment.amount_base.toFixed(2),
          notes: payment.notes || null,
          payment_method: payment.payment_method
        },
        setup,
        legalClauses: legalClauses.map(clause => ({
          id: clause.id,
          label: clause.label,
          description: cleanText(clause.description)
        }))
      }
    }
  } catch {
    return { success: false, code: 'RECEIPT_LOAD_FAILED', error: context.translations.messages.loadFailed }
  }
}

export const createInvoice = async (payload = {}) => {
  const context = await getContext(payload, CREATE_PERMISSIONS)

  if (!context.authorized) return { success: false, code: context.code, error: context.error }
  const validation = safeParse(createInvoiceSchema(context.translations.validation), validationPayload(payload))

  if (!validation.success) return { success: false, code: 'VALIDATION_ERROR', error: validation.issues[0]?.message }
  const prepared = await prepareInvoiceData(validation.output, context.translations)

  if (!prepared.success) return { success: false, code: 'VALIDATION_ERROR', error: prepared.error }

  if (prepared.statusValue !== 'UNPAID') {
    return {
      success: false,
      code: 'INVALID_STATUS_TRANSITION',
      error: context.translations.validation.newInvoiceMustBeUnpaid
    }
  }

  if (prepared.newClient && !hasAnyPermission(context.session, QUICK_CLIENT_PERMISSIONS)) {
    return { success: false, code: 'FORBIDDEN', error: context.translations.messages.quickClientForbidden }
  }

  try {
    const invoice = await withSequentialNumberRetry(() =>
      prisma.$transaction(
        async transaction => {
          await assertNoMonthlyContractInvoice(transaction, prepared.data)

          const quickClient = prepared.newClient
            ? await createQuickClient(transaction, prepared.newClient, context.session.user.id)
            : null

          const invoiceNumber = await nextSequentialNumber(transaction, 'invoice', {
            prefix: `INV-${String(new Date().getUTCFullYear()).slice(-2)}-`,
            digits: 3
          })

          const created = await transaction.contractinvoice.create({
            data: {
              ...prepared.data,
              client_id: quickClient?.id || prepared.data.client_id,
              invoice_number: invoiceNumber,
              paid_amount: new Prisma.Decimal(0),
              remaining_balance: prepared.data.amount,
              ...(prepared.items.length ? { items: { create: prepared.items } } : {})
            }
          })

          await transaction.auditlog.create({
            data: {
              user_id: context.session.user.id,
              action: 'INVOICE_CREATED',
              module: 'CONTRACTS',
              details: {
                invoiceId: created.id,
                invoiceNumber,
                invoiceType: created.invoice_type,
                contractId: created.contract_id,
                clientId: created.client_id,
                quickClientCreated: Boolean(quickClient)
              }
            }
          })

          return created
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable }
      )
    )

    revalidateInvoices()

    return { success: true, data: { id: invoice.id }, message: context.translations.messages.created }
  } catch (error) {
    if (error?.code === 'ACTIVE_CONTRACT_INVOICE_EXISTS') {
      return {
        success: false,
        code: error.code,
        error: context.translations.messages.activeContractInvoiceExists
      }
    }

    if (error?.code === 'QUICK_CLIENT_EMAIL_EXISTS') {
      return {
        success: false,
        code: error.code,
        error: context.translations.validation.quickClientEmailExists,
        fieldErrors: { 'new_client.email': context.translations.validation.quickClientEmailExists }
      }
    }

    if (error?.code === 'P2002')
      return { success: false, code: 'DUPLICATE', error: context.translations.messages.duplicate }

    return { success: false, code: 'CREATE_FAILED', error: context.translations.messages.operationFailed }
  }
}

export const updateInvoice = async (id, payload = {}) => {
  const context = await getContext(payload, UPDATE_PERMISSIONS)

  if (!context.authorized) return { success: false, code: context.code, error: context.error }
  const invoiceId = normalizeId(id)
  const validation = safeParse(createInvoiceSchema(context.translations.validation), validationPayload(payload))

  if (!invoiceId || !validation.success)
    return {
      success: false,
      code: 'VALIDATION_ERROR',
      error: validation.issues?.[0]?.message || context.translations.messages.notFound
    }

  try {
    const current = await prisma.contractinvoice.findUnique({ where: { id: invoiceId }, select: invoiceSelect })

    if (!current || isHiddenAgencyInvoice(current)) {
      return { success: false, code: 'NOT_FOUND', error: context.translations.messages.notFound }
    }

    if (validation.output.status_id !== current.status_id) {
      return {
        success: false,
        code: 'STATUS_CHANGE_REQUIRES_ACTION',
        error: context.translations.validation.statusChangeRequiresAction
      }
    }

    const prepared = await prepareInvoiceData(validation.output, context.translations, current)

    if (!prepared.success) return { success: false, code: 'VALIDATION_ERROR', error: prepared.error }

    if (prepared.newClient && !hasAnyPermission(context.session, QUICK_CLIENT_PERMISSIONS)) {
      return { success: false, code: 'FORBIDDEN', error: context.translations.messages.quickClientForbidden }
    }

    // Financial terms become immutable only after a settlement is posted. An
    // unpaid invoice has no ledger impact yet and must remain editable.
    const accountingLocked = hasPostedSettlement(current) || current.status?.value === 'CANCELLED'

    if (
      accountingLocked &&
      (prepared.data.invoice_type !== current.invoice_type ||
        prepared.data.contract_id !== current.contract_id ||
        prepared.data.client_id !== current.client_id ||
        prepared.data.currency !== current.currency ||
        Math.abs(toFiniteNumber(prepared.data.amount) - toFiniteNumber(current.amount)) > MONEY_TOLERANCE ||
        Math.abs(toFiniteNumber(prepared.data.exchange_rate) - toFiniteNumber(current.exchange_rate)) > 0.00005 ||
        !prepared.data.amount_base.equals(current.amount_base) ||
        prepared.data.issued_date.getTime() !== current.issued_date.getTime())
    ) {
      return { success: false, code: 'PAYMENT_FIELDS_LOCKED', error: context.translations.messages.paidLocked }
    }

    const updateData = accountingLocked
      ? {
          issued_date: current.issued_date,
          due_date: prepared.data.due_date,
          status_id: current.status_id
        }
      : {
          ...prepared.data,
          paid_amount: new Prisma.Decimal(0),
          remaining_balance: prepared.statusValue === 'CANCELLED' ? new Prisma.Decimal(0) : prepared.data.amount
        }

    await prisma.$transaction(async transaction => {
      const latest = await transaction.contractinvoice.findUnique({
        where: { id: invoiceId },
        select: {
          amount: true,
          paid_amount: true,
          remaining_balance: true,
          contract: { select: { service_type_id: true } },
          status: { select: { value: true } },
          payment_incomes: { select: { id: true }, take: 1 }
        }
      })

      if (!latest) {
        const error = new Error('INVOICE_NOT_FOUND')

        error.code = 'INVOICE_NOT_FOUND'
        throw error
      }

      if (!accountingLocked && hasPostedSettlement(latest)) {
        const error = new Error('ACCOUNTING_LOCK_CHANGED')

        error.code = 'ACCOUNTING_LOCK_CHANGED'
        throw error
      }

      await assertNoMonthlyContractInvoice(transaction, prepared.data, invoiceId)

      const quickClient =
        !accountingLocked && prepared.newClient
          ? await createQuickClient(transaction, prepared.newClient, context.session.user.id)
          : null

      await transaction.contractinvoice.update({
        where: { id: invoiceId },
        data: accountingLocked
          ? updateData
          : {
              ...updateData,
              client_id: quickClient?.id || prepared.data.client_id,
              items: {
                deleteMany: {},
                ...(prepared.items.length ? { create: prepared.items } : {})
              }
            }
      })
      await transaction.auditlog.create({
        data: {
          user_id: context.session.user.id,
          action: 'INVOICE_UPDATED',
          module: 'CONTRACTS',
          details: {
            invoiceId,
            invoiceNumber: current.invoice_number,
            invoiceType: prepared.data.invoice_type,
            quickClientCreated: Boolean(quickClient)
          }
        }
      })
    }, settlementTransactionOptions)

    revalidateInvoices()

    return { success: true, message: context.translations.messages.updated }
  } catch (error) {
    if (error?.code === 'ACTIVE_CONTRACT_INVOICE_EXISTS') {
      return {
        success: false,
        code: error.code,
        error: context.translations.messages.activeContractInvoiceExists
      }
    }

    if (error?.code === 'ACCOUNTING_LOCK_CHANGED') {
      return { success: false, code: 'PAYMENT_FIELDS_LOCKED', error: context.translations.messages.paidLocked }
    }

    if (error?.code === 'QUICK_CLIENT_EMAIL_EXISTS') {
      return {
        success: false,
        code: error.code,
        error: context.translations.validation.quickClientEmailExists,
        fieldErrors: { 'new_client.email': context.translations.validation.quickClientEmailExists }
      }
    }

    if (error?.code === 'P2002') {
      return { success: false, code: 'DUPLICATE', error: context.translations.messages.duplicate }
    }

    return { success: false, code: 'UPDATE_FAILED', error: context.translations.messages.operationFailed }
  }
}

export const updateInvoiceStatus = async (id, statusId, payload = {}) => {
  const context = await getContext(payload, STATUS_PERMISSIONS)

  if (!context.authorized) return { success: false, code: context.code, error: context.error }
  const invoiceId = normalizeId(id)
  const nextStatusId = normalizeId(statusId)
  const cancellationReason = cleanText(payload.reason)

  if (!invoiceId || !nextStatusId) {
    return { success: false, code: 'VALIDATION_ERROR', error: context.translations.messages.notFound }
  }

  try {
    const [invoice, nextStatus] = await Promise.all([
      prisma.contractinvoice.findUnique({
        where: { id: invoiceId },
        select: {
          id: true,
          invoice_number: true,
          status_id: true,
          amount: true,
          paid_amount: true,
          remaining_balance: true,
          contract: { select: { service_type_id: true } },
          status: { select: { value: true } },
          payment_incomes: { select: { id: true }, take: 1 }
        }
      }),
      prisma.option.findFirst({
        where: {
          id: nextStatusId,
          category: 'INVOICE_STATUS',
          value: { in: INVOICE_STATUS_VALUES },
          is_active: true
        },
        select: { id: true, value: true }
      })
    ])

    if (!invoice || isHiddenAgencyInvoice(invoice) || !nextStatus) {
      return { success: false, code: 'NOT_FOUND', error: context.translations.messages.notFound }
    }

    if (invoice.status_id === nextStatus.id) {
      return { success: true, message: context.translations.messages.statusUpdated }
    }

    // Payment settlement is the only path into PARTIALLY_PAID or PAID. The
    // only manual lifecycle action is cancelling a fully unpaid invoice.
    if (invoice.status.value !== 'UNPAID' || nextStatus.value !== 'CANCELLED') {
      return {
        success: false,
        code: 'IMMUTABLE_STATUS',
        error: context.translations.messages.immutableStatus
      }
    }

    if (!cancellationReason) {
      return {
        success: false,
        code: 'CANCELLATION_REASON_REQUIRED',
        error: context.translations.validation.cancellationReasonRequired
      }
    }

    if (cancellationReason.length > 1000) {
      return {
        success: false,
        code: 'CANCELLATION_REASON_TOO_LONG',
        error: context.translations.validation.cancellationReasonTooLong
      }
    }

    if (hasPostedSettlement(invoice)) {
      return {
        success: false,
        code: 'ACCOUNTING_REVERSAL_REQUIRED',
        error: context.translations.messages.paidLocked
      }
    }

    const cancelledAt = new Date()

    await prisma.$transaction(async transaction => {
      const latest = await transaction.contractinvoice.findUnique({
        where: { id: invoice.id },
        select: {
          id: true,
          amount: true,
          paid_amount: true,
          remaining_balance: true,
          status_id: true,
          status: { select: { value: true } },
          payment_incomes: { select: { id: true }, take: 1 }
        }
      })

      if (!latest) {
        const error = new Error('INVOICE_NOT_FOUND')

        error.code = 'INVOICE_NOT_FOUND'
        throw error
      }

      if (latest.status.value !== 'UNPAID' || hasPostedSettlement(latest)) {
        const error = new Error('IMMUTABLE_STATUS')

        error.code = 'IMMUTABLE_STATUS'
        throw error
      }

      await transaction.contractinvoice.update({
        where: { id: latest.id },
        data: { status_id: nextStatus.id, remaining_balance: new Prisma.Decimal(0) }
      })

      await transaction.auditlog.create({
        data: {
          user_id: context.session.user.id,
          action: 'INVOICE_CANCELLED',
          module: 'CONTRACTS',
          details: {
            invoiceId: invoice.id,
            invoiceNumber: invoice.invoice_number,
            fromStatus: invoice.status.value,
            toStatus: nextStatus.value,
            paidAmount: invoice.paid_amount.toString(),
            voidedOutstanding: invoice.remaining_balance.toString(),
            reason: cancellationReason,
            cancelledByUserId: context.session.user.id,
            cancelledAt: cancelledAt.toISOString()
          }
        }
      })
    }, settlementTransactionOptions)

    revalidateInvoices()

    return { success: true, message: context.translations.messages.cancelled }
  } catch (error) {
    if (error?.code === 'ACCOUNTING_REVERSAL_REQUIRED') {
      return { success: false, code: error.code, error: context.translations.messages.paidLocked }
    }

    if (error?.code === 'IMMUTABLE_STATUS') {
      return { success: false, code: error.code, error: context.translations.messages.immutableStatus }
    }

    return { success: false, code: 'STATUS_UPDATE_FAILED', error: context.translations.messages.operationFailed }
  }
}

export const deleteInvoice = async (id, payload = {}) => {
  const context = await getContext(payload, DELETE_PERMISSIONS)

  if (!context.authorized) return { success: false, code: context.code, error: context.error }
  const invoiceId = normalizeId(id)

  if (!invoiceId) return { success: false, code: 'NOT_FOUND', error: context.translations.messages.notFound }

  try {
    const invoice = await prisma.contractinvoice.findUnique({ where: { id: invoiceId }, select: invoiceSelect })

    if (!invoice || isHiddenAgencyInvoice(invoice)) {
      return { success: false, code: 'NOT_FOUND', error: context.translations.messages.notFound }
    }

    if (hasPostedSettlement(invoice))
      return { success: false, code: 'PAID_LOCKED', error: context.translations.messages.paidDeleteBlocked }

    await prisma.$transaction(async transaction => {
      const latest = await transaction.contractinvoice.findUnique({ where: { id: invoiceId }, select: invoiceSelect })

      if (!latest || hasPostedSettlement(latest)) {
        const error = new Error('ACCOUNTING_REVERSAL_REQUIRED')

        error.code = 'ACCOUNTING_REVERSAL_REQUIRED'
        throw error
      }

      await transaction.contractinvoice.delete({ where: { id: invoiceId } })
      await transaction.auditlog.create({
        data: {
          user_id: context.session.user.id,
          action: 'INVOICE_DELETED',
          module: 'CONTRACTS',
          details: { invoiceId, invoiceNumber: invoice.invoice_number }
        }
      })
    }, settlementTransactionOptions)

    revalidateInvoices()

    return { success: true, message: context.translations.messages.deleted }
  } catch (error) {
    if (error?.code === 'ACCOUNTING_REVERSAL_REQUIRED') {
      return { success: false, code: error.code, error: context.translations.messages.paidDeleteBlocked }
    }

    return { success: false, code: 'DELETE_FAILED', error: context.translations.messages.operationFailed }
  }
}

export const recordInvoicePayment = async (id, payload = {}) => {
  const context = await getContext(payload, PAYMENT_PERMISSIONS)

  if (!context.authorized) return { success: false, code: context.code, error: context.error }
  const invoiceId = normalizeId(id)

  const validation = safeParse(recordInvoicePaymentSchema(context.translations.validation), {
    payment_date: payload?.payment_date,
    amount: String(payload?.amount ?? ''),
    payment_method_id: payload?.payment_method_id,
    notes: payload?.notes || ''
  })

  if (!invoiceId || !validation.success)
    return {
      success: false,
      code: 'VALIDATION_ERROR',
      error: validation.issues?.[0]?.message || context.translations.messages.notFound
    }

  try {
    const [invoice, receiver] = await Promise.all([
      prisma.contractinvoice.findUnique({ where: { id: invoiceId }, select: invoiceSelect }),
      prisma.hrmstaff.findFirst({
        where: { user_id: context.session.user.id, status: { not: 'TERMINATED' } },
        select: { id: true }
      })
    ])

    if (!invoice || isHiddenAgencyInvoice(invoice)) {
      return { success: false, code: 'NOT_FOUND', error: context.translations.messages.notFound }
    }

    if (invoice.status.value === 'CANCELLED')
      return { success: false, code: 'INVOICE_CANCELLED', error: context.translations.messages.paidLocked }
    if (invoice.status.value === 'PAID' || toFiniteNumber(invoice.remaining_balance) <= 0.005)
      return { success: false, code: 'ALREADY_PAID', error: context.translations.messages.alreadyPaid }

    const paymentAmount = toFiniteNumber(validation.output.amount)

    if (paymentAmount <= 0 || paymentAmount - toFiniteNumber(invoice.remaining_balance) > 0.005) {
      return { success: false, code: 'INVOICE_OVERPAYMENT', error: context.translations.validation.fullPaymentRequired }
    }

    const paymentDate = toUtcDateOnly(validation.output.payment_date)
    const today = toUtcDateOnly(new Date())

    if (!paymentDate || paymentDate < invoice.issued_date || paymentDate > today) {
      return { success: false, code: 'INVALID_PAYMENT_DATE', error: context.translations.validation.dateRangeInvalid }
    }

    const executionTimestamp = new Date()
    const snapshotRate = toFiniteNumber(invoice.exchange_rate)
    const paymentBaseAfn = normalizeToAfn(paymentAmount, invoice.currency, snapshotRate)

    const project =
      invoice.invoice_type === 'CONTRACT'
        ? await prisma.project.findFirst({
            where: { contract_id: invoice.contract_id, client_id: invoice.client_id },
            select: { id: true },
            orderBy: { created_at: 'desc' }
          })
        : null

    const income = await prisma.$transaction(async transaction => {
      const currentInvoice = await transaction.contractinvoice.findUnique({
        where: { id: invoice.id },
        select: {
          invoice_type: true,
          contract_id: true,
          client_id: true,
          issued_date: true,
          currency: true,
          exchange_rate: true,
          status: { select: { value: true } }
        }
      })

      if (
        !currentInvoice ||
        currentInvoice.status.value === 'CANCELLED' ||
        currentInvoice.invoice_type !== invoice.invoice_type ||
        currentInvoice.contract_id !== invoice.contract_id ||
        currentInvoice.client_id !== invoice.client_id ||
        currentInvoice.currency !== invoice.currency ||
        Math.abs(toFiniteNumber(currentInvoice.exchange_rate) - snapshotRate) > 0.00005 ||
        paymentDate < currentInvoice.issued_date
      ) {
        throw new InvoiceSettlementError(
          'INVOICE_CHANGED',
          'The invoice changed while the payment was being recorded. Reload and try again.'
        )
      }

      const { paymentMethod, incomeType } = await resolveInvoicePaymentSystemOptions(
        transaction,
        validation.output.payment_method_id
      )

      const createdIncome = await transaction.financeincome.create({
        data: {
          receipt_voucher_number: `RCT-${String(executionTimestamp.getUTCFullYear()).slice(-2).padStart(2, '0')}-${randomUUID().replaceAll('-', '').slice(-8).toUpperCase()}`,
          invoice_id: invoice.id,
          client_id: invoice.client_id,
          contract_id: invoice.contract_id,
          project_id: project?.id || null,
          received_by_id: receiver?.id || null,
          status: 'PAID',
          name: `${invoice.invoice_number} - ${invoice.contract?.title || invoice.items[0]?.description || invoice.client.company_name}`,
          payment_method_id: paymentMethod.id,
          payment_date: paymentDate,
          notes: validation.output.notes || null,
          income_type_id: incomeType.id,
          total_amount: new Prisma.Decimal(paymentAmount),
          currency: invoice.currency,
          paid_amount: new Prisma.Decimal(paymentAmount),
          remind_amount: new Prisma.Decimal(0),
          exchange_rate: new Prisma.Decimal(snapshotRate),
          fx_snapshot_at: executionTimestamp,
          amount_base: new Prisma.Decimal(paymentBaseAfn)
        }
      })

      await postBalancedJournal(transaction, {
        sourceType: 'INVOICE_COLLECTION',
        sourceId: createdIncome.id,
        currency: invoice.currency,
        exchangeRate: snapshotRate,
        entryDate: paymentDate,
        description: `Invoice collection: ${invoice.invoice_number}`,
        postedByUserId: context.session.user.id,
        lines: [
          {
            accountCode: cashAccountCode(paymentMethod),
            debitAmount: paymentAmount,
            debitBase: paymentBaseAfn,
            description: `Invoice collection via ${paymentMethod.label}`
          },
          {
            accountCode: `REVENUE-${incomeType.value}`,
            creditAmount: paymentAmount,
            creditBase: paymentBaseAfn,
            description: `Invoice collection: ${invoice.invoice_number}`
          }
        ]
      })

      const settlement = await syncInvoiceSettlement(transaction, invoice.id)

      await transaction.auditlog.create({
        data: {
          user_id: context.session.user.id,
          action: 'INVOICE_PAYMENT_RECORDED',
          module: 'CONTRACTS',
          details: {
            invoiceId: invoice.id,
            invoiceNumber: invoice.invoice_number,
            incomeId: createdIncome.id,
            paymentMethod: paymentMethod.value,
            paymentAmount: paymentAmount.toFixed(2),
            paymentBaseAfn: paymentBaseAfn.toFixed(2),
            fxRate: snapshotRate.toFixed(4),
            fxSnapshotAt: executionTimestamp.toISOString(),
            invoiceStatus: settlement.status.value,
            remainingBalance: settlement.remaining_balance.toString()
          }
        }
      })

      return createdIncome
    }, settlementTransactionOptions)

    revalidateInvoices()

    return { success: true, data: { incomeId: income.id }, message: context.translations.messages.paymentRecorded }
  } catch (error) {
    if (error instanceof InvoiceSettlementError) {
      return {
        success: false,
        code: error.code,
        error:
          error.code === 'INVOICE_OVERPAYMENT' ? context.translations.validation.fullPaymentRequired : error.message
      }
    }

    if (error?.code === 'P2028') {
      return { success: false, code: error.code, error: context.translations.messages.paymentTimedOut }
    }

    return { success: false, code: 'PAYMENT_FAILED', error: context.translations.messages.paymentFailed }
  }
}
