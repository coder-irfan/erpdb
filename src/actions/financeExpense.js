'use server'

import { revalidatePath } from 'next/cache'

import { Prisma } from '@prisma/client'
import { safeParse } from 'valibot'

import { i18n } from '@/configs/i18n'
import { getFinanceExpenseDictionary } from '@/data/dictionaries/financeExpense'
import { STATUS_GROUPS } from '@/data/systemStatuses'
import { authorizeAction } from '@/libs/actionAuthorization'
import { getCompanySetupRecord } from '@/libs/companySetup'
import { cashAccountCode, postBalancedJournal } from '@/libs/generalLedger'
import { prisma } from '@/libs/prisma'
import { serializeData } from '@/libs/serialize'
import { createFinanceExpenseSchema } from '@/schemas/financeExpense'
import { toUtcDateOnly } from '@/utils/contractDuration'
import {
  SYSTEM_BASE_CURRENCY,
  convertToBaseCurrency,
  normalizeToAfnDecimal,
  roundMoney,
  sumBaseAtLockedRatesToUsd,
  toFiniteNumber
} from '@/utils/formatCurrency'
import { hasAdministrativeRole, hasAnyPermission, hasPermission } from '@/utils/rbac'

const READ_PERMISSIONS = [
  'finance_expense:read',
  'finance_expense_amounts:read',
  'finance_expense_receipts:read',
  'finance_expense:read_own',
  'finance_expense:read_team'
]

const FORM_PERMISSIONS = ['finance_expense:read', 'finance_expense:create', 'finance_expense:update']
const CREATE_PERMISSIONS = ['finance_expense:create']
const UPDATE_PERMISSIONS = ['finance_expense:update']
const DELETE_PERMISSIONS = ['finance_expense:delete']
const APPROVE_PERMISSIONS = ['finance_expense:approve']
const REJECT_PERMISSIONS = ['finance_expense:reject']
const PAY_PERMISSIONS = ['finance_expense:pay']
const REVERSE_PERMISSIONS = ['finance_expense:reverse']
const DEFAULT_PAGE_SIZE = 10
const MAX_PAGE_SIZE = 100


// New uploads are served through the protected `/api/uploads` route. Keep the
// legacy public image location valid as well so historic expenses remain editable.
const RECEIPT_PATH_PATTERN =
  /^\/(?:(?:api\/)?uploads\/expense-receipts|uploads\/images)\/[a-zA-Z0-9._-]+\.(?:avif|bmp|gif|jpe?g|pdf|png|svg|webp|docx|txt)$/i

const APPROVAL_STATUSES = new Set(STATUS_GROUPS.EXPENSE_APPROVAL)
const DATE_ONLY_PATTERN = /^\d{4}-\d{2}-\d{2}$/

const optionSelect = {
  id: true,
  label: true,
  value: true,
  color_code: true,
  is_default: true
}

const projectSelect = {
  id: true,
  project_code: true,
  title: true,
  client_id: true,
  currency: true,
  exchange_rate: true,
  client: { select: { id: true, company_name: true } }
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

const expenseSelect = {
  id: true,
  voucher_number: true,
  vendor_payee: true,
  inventory_movement_id: true,
  is_inventory_allocation: true,
  approval_status: true,
  approved_at: true,
  paid_at: true,
  rejection_reason: true,
  reversal_reason: true,
  reversal_of_id: true,
  is_reversal: true,
  project_id: true,
  spent_by_id: true,
  payment_method_id: true,
  receipt_url: true,
  notes: true,
  expense_date: true,
  details: true,
  expense_type_id: true,
  quantity: true,
  unit_price: true,
  sub_total: true,
  exchange_rate: true,
  fx_snapshot_at: true,
  created_at: true,
  updated_at: true,
  amount_base: true,
  currency: true,
  expense_type: { select: optionSelect },
  payment_method: { select: optionSelect },
  project: { select: projectSelect },
  spent_by: { select: staffSelect },
  approved_by: { select: staffSelect },
  processed_by: { select: staffSelect },
  reversal: { select: { id: true, voucher_number: true, reversal_reason: true, expense_date: true } },
  reversal_of: { select: { id: true, voucher_number: true, details: true } }
}

const normalizeLocale = locale => (i18n.locales.includes(locale) ? locale : i18n.defaultLocale)
const normalizeId = value => (typeof value === 'string' ? value.trim() : '')

const parseFilterDate = value =>
  typeof value === 'string' && DATE_ONLY_PATTERN.test(value) ? toUtcDateOnly(value) : null

const iso = value => value?.toISOString() || null
const numberString = (value, scale = 2) => (value == null ? null : toFiniteNumber(value).toFixed(scale))
const withFullName = staff => (staff ? { ...staff, full_name: `${staff.first_name} ${staff.last_name}`.trim() } : null)

const normalizeExpense = expense =>
  serializeData({
    ...expense,

    // The linked refund is the accounting source of truth. This also keeps
    // historic records, created before the original status was updated, from
    // being presented as paid after they have been refunded.
    approval_status: expense.reversal && !expense.is_reversal ? 'REVERSED' : expense.approval_status,
    unit_price: numberString(expense.unit_price),
    sub_total: numberString(expense.sub_total),
    exchange_rate: numberString(expense.exchange_rate, 4),
    fx_snapshot_at: iso(expense.fx_snapshot_at),
    approved_at: iso(expense.approved_at),
    paid_at: iso(expense.paid_at),
    total_usd: numberString(convertToBaseCurrency(expense.sub_total, expense.currency, expense.exchange_rate, 'USD')),
    amount_base: numberString(expense.amount_base),
    expense_date: iso(expense.expense_date),
    created_at: iso(expense.created_at),
    updated_at: iso(expense.updated_at),
    spent_by: withFullName(expense.spent_by),
    approved_by: withFullName(expense.approved_by),
    processed_by: withFullName(expense.processed_by)
  })

const redactExpenseForViewer = (expense, session) => {
  const normalized = { ...expense }
  const canViewAmounts = hasPermission(session, 'finance:read') || hasPermission(session, 'finance_expense_amounts:read')

  const canViewReceipts =
    hasPermission(session, 'finance:read') ||
    hasPermission(session, 'finance_expense_receipts:read') ||
    hasPermission(session, 'finance_expense:download_attachment')

  if (!canViewAmounts) {
    ;['quantity', 'unit_price', 'sub_total', 'exchange_rate', 'total_usd', 'amount_base', 'currency'].forEach(
      key => (normalized[key] = null)
    )
  }

  if (!canViewReceipts) normalized.receipt_url = null

  return normalized
}

const getContext = async (payload, permissions) => {
  const locale = normalizeLocale(payload?.locale)
  const translations = getFinanceExpenseDictionary(locale)
  const authorization = await authorizeAction(permissions)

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

  return { authorized: true, session: authorization.session, translations, locale }
}

const getExpenseReadScope = session => {
  const canReadEveryExpense =
    hasPermission(session, 'finance:read') ||
    hasPermission(session, 'finance_expense:read') ||
    hasPermission(session, 'finance_expense_amounts:read') ||
    hasPermission(session, 'finance_expense_receipts:read')

  if (canReadEveryExpense) return null

  const userId = session?.user?.id
  const scopes = []

  if (userId && hasPermission(session, 'finance_expense:read_own')) {
    scopes.push({ spent_by: { is: { user_id: userId } } })
  }

  if (userId && hasPermission(session, 'finance_expense:read_team')) {
    scopes.push({ project: { is: { project_manager: { is: { user_id: userId } } } } })
  }

  return scopes.length > 0 ? { OR: scopes } : { id: '__forbidden__' }
}

const revalidateExpensePages = () => {
  revalidatePath('/[lang]/finance/expenses', 'page')
  revalidatePath('/[lang]/projects', 'page')
}

const buildExpenseVoucherNumber = async (transaction = prisma) => {
  const year = String(new Date().getUTCFullYear()).slice(-2)
  const prefix = `EXP-${year}-`

  const existing = await transaction.financeexpense.findMany({
    where: { voucher_number: { startsWith: prefix } },
    select: { voucher_number: true }
  })

  const lastSequence = existing.reduce((highest, item) => {
    const suffix = item.voucher_number?.slice(prefix.length) || ''

    return /^\d+$/.test(suffix) ? Math.max(highest, Number.parseInt(suffix, 10)) : highest
  }, 0)

  return `${prefix}${String(lastSequence + 1).padStart(3, '0')}`
}

const validationPayload = payload => ({
  vendor_payee: payload?.vendor_payee ?? '',
  details: payload?.details ?? '',
  expense_type_id: payload?.expense_type_id ?? '',
  project_id: payload?.project_id ?? '',
  spent_by_id: payload?.spent_by_id ?? '',
  payment_method_id: payload?.payment_method_id ?? '',
  expense_date: payload?.expense_date ?? '',
  quantity: String(payload?.quantity ?? '1'),
  unit_price: String(payload?.unit_price ?? ''),
  currency: payload?.currency ?? 'AFN',
  exchange_rate: String(payload?.exchange_rate ?? '65'),
  receipt_url: payload?.receipt_url ?? '',
  notes: payload?.notes ?? ''
})

const prepareExpenseData = async (values, translations, current = null) => {
  const projectId = normalizeId(values.project_id)
  const staffId = normalizeId(values.spent_by_id)
  const typeId = normalizeId(values.expense_type_id)
  const paymentMethodId = normalizeId(values.payment_method_id)

  const [project, staff, expenseType, paymentMethod] = await Promise.all([
    projectId
      ? prisma.project.findUnique({
          where: { id: projectId },
          select: { id: true, currency: true, exchange_rate: true }
        })
      : null,
    staffId ? prisma.hrmstaff.findUnique({ where: { id: staffId }, select: { id: true } }) : null,
    prisma.option.findFirst({
      where: { id: typeId, category: 'EXPENSE_TYPE', is_active: true },
      select: { id: true }
    }),
    paymentMethodId
      ? prisma.option.findFirst({
          where: { id: paymentMethodId, category: 'PAYMENT_METHOD', is_active: true },
          select: { id: true }
        })
      : null
  ])

  if ((projectId && !project) || (staffId && !staff) || !expenseType || (paymentMethodId && !paymentMethod)) {
    return { success: false, error: translations.validation.invalidRelation }
  }

  const receiptUrl = values.receipt_url || null

  if (receiptUrl && !RECEIPT_PATH_PATTERN.test(receiptUrl)) {
    return { success: false, error: translations.validation.invalidReceipt }
  }

  const quantity = Number.parseInt(values.quantity, 10)
  const unitPrice = new Prisma.Decimal(values.unit_price)
  const currency = values.currency
  const exchangeRate = new Prisma.Decimal(values.exchange_rate)

  const financialSettingsChanged =
    !current || current.currency !== currency || !current.exchange_rate.equals(exchangeRate)

  if (!Number.isSafeInteger(quantity) || quantity <= 0 || !unitPrice.greaterThan(0) || !exchangeRate.greaterThan(0)) {
    return { success: false, error: translations.validation.positiveInvalid }
  }

  const expenseDate = toUtcDateOnly(values.expense_date)

  if (!expenseDate) return { success: false, error: translations.validation.dateInvalid }

  const subTotal = unitPrice.mul(quantity).toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP)
  const amountBase = normalizeToAfnDecimal(subTotal, currency, exchangeRate)

  return {
    success: true,
    data: {
      vendor_payee: values.vendor_payee || '',
      project_id: projectId || null,
      spent_by_id: staffId || null,
      payment_method_id: paymentMethodId || null,
      receipt_url: receiptUrl,
      notes: values.notes || null,
      expense_date: expenseDate,
      details: values.details,
      expense_type_id: typeId,
      quantity,
      unit_price: unitPrice,
      sub_total: subTotal,
      exchange_rate: exchangeRate,
      fx_snapshot_at: financialSettingsChanged ? new Date() : current.fx_snapshot_at || new Date(),
      amount_base: amountBase,
      currency
    }
  }
}

export const getFinanceExpenses = async (payload = {}) => {
  const context = await getContext(payload, READ_PERMISSIONS)

  if (!context.authorized) return { success: false, code: context.code, error: context.error }

  const page = Math.max(1, Number.parseInt(payload.page, 10) || 1)
  const limit = Math.min(MAX_PAGE_SIZE, Math.max(1, Number.parseInt(payload.limit, 10) || DEFAULT_PAGE_SIZE))
  const search = typeof payload.search === 'string' ? payload.search.trim() : ''
  const typeId = normalizeId(payload.typeId)
  const projectId = normalizeId(payload.projectId)
  const staffId = normalizeId(payload.staffId)
  const approvalStatus = APPROVAL_STATUSES.has(payload.approvalStatus) ? payload.approvalStatus : ''
  const recordKind = payload.recordKind === 'REFUNDS' ? 'REFUNDS' : 'EXPENSES'
  const startDate = parseFilterDate(payload.startDate)
  const endDate = parseFilterDate(payload.endDate)

  if (
    (payload.startDate && !startDate) ||
    (payload.endDate && !endDate) ||
    (startDate && endDate && startDate > endDate)
  ) {
    return { success: false, code: 'INVALID_DATE_RANGE', error: context.translations.validation.dateRangeInvalid }
  }

  const readScope = getExpenseReadScope(context.session)

  const where = {
    AND: [
      readScope,
      typeId && { expense_type_id: typeId },
      projectId && { project_id: projectId },
      staffId && { spent_by_id: staffId },
      approvalStatus &&
        (approvalStatus === 'REVERSED'
          ? { OR: [{ approval_status: 'REVERSED' }, { reversal: { isNot: null } }] }
          : approvalStatus === 'PAID'
            ? { AND: [{ approval_status: 'PAID' }, { reversal: { is: null } }] }
            : { approval_status: approvalStatus }),
      { is_reversal: recordKind === 'REFUNDS' },
      (startDate || endDate) && {
        expense_date: {
          ...(startDate && { gte: startDate }),
          ...(endDate && { lte: endDate })
        }
      },
      search
        ? {
            OR: [
              { details: { contains: search } },
              { vendor_payee: { contains: search } },
              { voucher_number: { contains: search } },
              { project: { is: { title: { contains: search } } } },
              { spent_by: { is: { OR: [{ first_name: { contains: search } }, { last_name: { contains: search } }] } } }
            ]
          }
        : null
    ].filter(Boolean)
  }

  const statusWhere = status => ({
    AND: [...where.AND, { approval_status: status }, ...(status === 'PAID' ? [{ reversal: { is: null } }] : [])]
  })

  try {
    const [totalCount, expenses, pending, approved, paid, reversed, refundTotal, refundMonth, summaryRows] = await Promise.all([
      prisma.financeexpense.count({ where }),
      prisma.financeexpense.findMany({
        where,
        select: expenseSelect,
        orderBy: { created_at: 'desc' },
        skip: (page - 1) * limit,
        take: limit
      }),
      prisma.financeexpense.aggregate({
        where: statusWhere('PENDING_APPROVAL'),
        _sum: { amount_base: true }
      }),
      prisma.financeexpense.aggregate({
        where: statusWhere('APPROVED'),
        _sum: { amount_base: true }
      }),
      prisma.financeexpense.aggregate({
        where: statusWhere('PAID'),
        _sum: { amount_base: true }
      }),
      prisma.financeexpense.aggregate({
        where: {
          AND: [
            ...where.AND,
            { is_reversal: false },
            { OR: [{ approval_status: 'REVERSED' }, { reversal: { isNot: null } }] }
          ]
        },
        _sum: { amount_base: true }
      }),
      prisma.financeexpense.aggregate({ where, _sum: { amount_base: true } }),
      prisma.financeexpense.aggregate({
        where: {
          AND: [
            ...where.AND,
            {
              expense_date: {
                gte: new Date(Date.UTC(new Date().getUTCFullYear(), new Date().getUTCMonth(), 1)),
                lt: new Date(Date.UTC(new Date().getUTCFullYear(), new Date().getUTCMonth() + 1, 1))
              }
            }
          ]
        },
        _sum: { amount_base: true }
      }),
      prisma.financeexpense.findMany({
        where,
        select: { amount_base: true, exchange_rate: true, approval_status: true, is_reversal: true, reversal: { select: { id: true } }, expense_date: true }
      })
    ])

    const canViewAmounts = hasPermission(context.session, 'finance:read') || hasPermission(context.session, 'finance_expense_amounts:read')
    const sumUsd = rows => sumBaseAtLockedRatesToUsd(rows)
    const currentMonthStart = new Date(Date.UTC(new Date().getUTCFullYear(), new Date().getUTCMonth(), 1))
    const currentMonthEnd = new Date(Date.UTC(new Date().getUTCFullYear(), new Date().getUTCMonth() + 1, 1))

    const currentMonthRows = summaryRows.filter(
      row => row.expense_date >= currentMonthStart && row.expense_date < currentMonthEnd
    )

    const rowsForStatus = status =>
      summaryRows.filter(row => {
        if (status === 'PAID') return row.approval_status === 'PAID' && !row.reversal
        if (status === 'REVERSED')
          return !row.is_reversal && (row.approval_status === 'REVERSED' || row.reversal)

        return row.approval_status === status
      })

    const summary =
      recordKind === 'REFUNDS'
        ? {
            refundTotal: canViewAmounts ? Math.abs(roundMoney(refundTotal._sum.amount_base)) : null,
            refundTotalUsd: canViewAmounts ? Math.abs(sumUsd(summaryRows)) : null,
            refundCount: totalCount,
            refundMonth: canViewAmounts ? Math.abs(roundMoney(refundMonth._sum.amount_base)) : null,
            refundMonthUsd: canViewAmounts ? Math.abs(sumUsd(currentMonthRows)) : null,
            refundAverage:
              canViewAmounts && totalCount ? Math.abs(roundMoney(refundTotal._sum.amount_base)) / totalCount : null,
            refundAverageUsd: canViewAmounts && totalCount ? roundMoney(Math.abs(sumUsd(summaryRows)) / totalCount) : null
          }
        : {
            pending: canViewAmounts ? roundMoney(pending._sum.amount_base) : null,
            pendingUsd: canViewAmounts ? sumUsd(rowsForStatus('PENDING_APPROVAL')) : null,
            approved: canViewAmounts ? roundMoney(approved._sum.amount_base) : null,
            approvedUsd: canViewAmounts ? sumUsd(rowsForStatus('APPROVED')) : null,
            paid: canViewAmounts ? roundMoney(paid._sum.amount_base) : null,
            paidUsd: canViewAmounts ? sumUsd(rowsForStatus('PAID')) : null,
            reversed: canViewAmounts ? roundMoney(reversed._sum.amount_base) : null,
            reversedUsd: canViewAmounts ? sumUsd(rowsForStatus('REVERSED')) : null
          }

    return {
      success: true,
      data: {
        expenses: expenses.map(expense => redactExpenseForViewer(normalizeExpense(expense), context.session)),
        totalCount,
        page,
        baseCurrency: SYSTEM_BASE_CURRENCY,
        summary
      }
    }
  } catch {
    return { success: false, code: 'EXPENSE_LOAD_FAILED', error: context.translations.messages.loadFailed }
  }
}

export const getFinanceExpenseFormOptions = async (payload = {}) => {
  const context = await getContext(payload, FORM_PERMISSIONS)

  if (!context.authorized) return { success: false, code: context.code, error: context.error }

  try {
    const [expenseTypes, paymentMethods, projects, staff, setup] = await Promise.all([
      prisma.option.findMany({
        where: { category: 'EXPENSE_TYPE', is_active: true },
        select: optionSelect,
        orderBy: [{ sort_order: 'asc' }, { label: 'asc' }]
      }),
      prisma.option.findMany({
        where: { category: 'PAYMENT_METHOD', is_active: true },
        select: optionSelect,
        orderBy: [{ sort_order: 'asc' }, { label: 'asc' }]
      }),
      prisma.project.findMany({ select: projectSelect, orderBy: { created_at: 'desc' }, take: 500 }),
      prisma.hrmstaff.findMany({
        where: { status: { not: 'TERMINATED' } },
        select: staffSelect,
        orderBy: [{ first_name: 'asc' }, { last_name: 'asc' }],
        take: 500
      }),
      getCompanySetupRecord()
    ])

    return {
      success: true,
      data: {
        expenseTypes,
        paymentMethods,
        projects: projects.map(project => ({
          ...project,
          exchange_rate: numberString(project.exchange_rate, 4)
        })),
        staff: staff.map(withFullName),
        baseCurrency: SYSTEM_BASE_CURRENCY,
        exchangeRate: setup.usd_afn_exchange_rate || '65.0000'
      }
    }
  } catch (error) {
    console.error('Failed to load finance expense form options:', error)

    return {
      success: false,
      code: 'EXPENSE_OPTIONS_LOAD_FAILED',
      error: context.translations.messages.optionsLoadFailed
    }
  }
}

// Refunds only need a payment method. Keep this independent from the larger
// expense-form options request so an unrelated form option cannot leave the
// refund payment-method dropdown empty.
export const getFinanceExpensePaymentMethods = async (payload = {}) => {
  const context = await getContext(payload, READ_PERMISSIONS)

  if (!context.authorized) return { success: false, code: context.code, error: context.error }

  try {
    const paymentMethods = await prisma.option.findMany({
      where: { category: 'PAYMENT_METHOD', is_active: true },
      select: optionSelect,
      orderBy: [{ sort_order: 'asc' }, { label: 'asc' }]
    })

    return { success: true, data: paymentMethods }
  } catch (error) {
    console.error('Failed to load finance expense refund payment methods:', error)

    return {
      success: false,
      code: 'EXPENSE_PAYMENT_METHODS_LOAD_FAILED',
      error: context.translations.messages.optionsLoadFailed
    }
  }
}

export const getFinanceExpenseDetail = async (id, payload = {}) => {
  const context = await getContext(payload, READ_PERMISSIONS)

  if (!context.authorized) return { success: false, code: context.code, error: context.error }

  try {
    const readScope = getExpenseReadScope(context.session)

    const expense = await prisma.financeexpense.findFirst({
      where: {
        AND: [{ id: normalizeId(id) }, ...(readScope ? [readScope] : [])]
      },
      select: expenseSelect
    })

    if (!expense) return { success: false, code: 'NOT_FOUND', error: context.translations.messages.notFound }

    return { success: true, data: redactExpenseForViewer(normalizeExpense(expense), context.session) }
  } catch {
    return { success: false, code: 'EXPENSE_DETAIL_LOAD_FAILED', error: context.translations.messages.detailLoadFailed }
  }
}

export const createFinanceExpense = async (payload = {}) => {
  const context = await getContext(payload, CREATE_PERMISSIONS)

  if (!context.authorized) return { success: false, code: context.code, error: context.error }

  const validation = safeParse(createFinanceExpenseSchema(context.translations.validation), validationPayload(payload))

  if (!validation.success) return { success: false, code: 'VALIDATION_ERROR', error: validation.issues[0]?.message }

  try {
    const prepared = await prepareExpenseData(validation.output, context.translations)

    if (!prepared.success) return { success: false, code: 'VALIDATION_ERROR', error: prepared.error }

    const expense = await prisma.$transaction(async transaction => {
      const created = await transaction.financeexpense.create({
        data: {
          ...prepared.data,
          approval_status: 'PENDING_APPROVAL',
          voucher_number: await buildExpenseVoucherNumber()
        },
        select: { id: true, approval_status: true }
      })

      await transaction.auditlog.create({
        data: {
          user_id: context.session.user.id,
          action: 'FINANCE_EXPENSE_CREATED',
          module: 'FINANCE',
          details: {
            expenseId: created.id,
            projectId: prepared.data.project_id,
            subTotal: prepared.data.sub_total.toString(),
            currency: prepared.data.currency,
            hasNotes: Boolean(prepared.data.notes)
          }
        }
      })

      return created
    })

    revalidateExpensePages()

    return { success: true, data: expense, message: context.translations.messages.created }
  } catch {
    return { success: false, code: 'EXPENSE_CREATE_FAILED', error: context.translations.messages.operationFailed }
  }
}

export const updateFinanceExpense = async (id, payload = {}) => {
  const context = await getContext(payload, UPDATE_PERMISSIONS)

  if (!context.authorized) return { success: false, code: context.code, error: context.error }

  const expenseId = normalizeId(id)
  const validation = safeParse(createFinanceExpenseSchema(context.translations.validation), validationPayload(payload))

  if (!expenseId || !validation.success) {
    return {
      success: false,
      code: 'VALIDATION_ERROR',
      error: validation.issues?.[0]?.message || context.translations.messages.notFound
    }
  }

  try {
    const current = await prisma.financeexpense.findUnique({
      where: { id: expenseId },
      select: {
        id: true,
        approval_status: true,
        vendor_payee: true,
        project_id: true,
        spent_by_id: true,
        payment_method_id: true,
        expense_date: true,
        details: true,
        expense_type_id: true,
        quantity: true,
        unit_price: true,
        receipt_url: true,
        notes: true,
        currency: true,
        exchange_rate: true,
        sub_total: true,
        amount_base: true,
        fx_snapshot_at: true
      }
    })

    if (!current) return { success: false, code: 'NOT_FOUND', error: context.translations.messages.notFound }

    if (['APPROVED', 'PAID', 'REVERSED'].includes(current.approval_status)) {
      return { success: false, code: 'EXPENSE_LOCKED', error: context.translations.messages.locked }
    }

    const prepared = await prepareExpenseData(validation.output, context.translations, current)

    if (!prepared.success) return { success: false, code: 'VALIDATION_ERROR', error: prepared.error }
    await prisma.$transaction([
      prisma.financeexpense.update({
        where: { id: expenseId },
        data: {
          ...prepared.data,
          approval_status: 'PENDING_APPROVAL',
          rejection_reason: null,
          approved_by_id: null,
          approved_at: null
        }
      }),
      prisma.auditlog.create({
        data: {
          user_id: context.session.user.id,
          action: 'FINANCE_EXPENSE_UPDATED',
          module: 'FINANCE',
          details: {
            expenseId,
            projectId: prepared.data.project_id,
            subTotal: prepared.data.sub_total.toString(),
            previousValues: {
              vendor_payee: current.vendor_payee,
              project_id: current.project_id,
              spent_by_id: current.spent_by_id,
              payment_method_id: current.payment_method_id,
              expense_date: current.expense_date.toISOString(),
              details: current.details,
              expense_type_id: current.expense_type_id,
              quantity: current.quantity,
              unit_price: current.unit_price.toString(),
              receipt_url: current.receipt_url,
              notes: current.notes
            },
            newValues: {
              vendor_payee: prepared.data.vendor_payee,
              project_id: prepared.data.project_id,
              spent_by_id: prepared.data.spent_by_id,
              payment_method_id: prepared.data.payment_method_id,
              expense_date: prepared.data.expense_date.toISOString(),
              details: prepared.data.details,
              expense_type_id: prepared.data.expense_type_id,
              quantity: prepared.data.quantity,
              unit_price: prepared.data.unit_price.toString(),
              receipt_url: prepared.data.receipt_url,
              notes: prepared.data.notes
            }
          }
        }
      })
    ])

    revalidateExpensePages()

    return { success: true, data: { id: expenseId }, message: context.translations.messages.updated }
  } catch {
    return { success: false, code: 'EXPENSE_UPDATE_FAILED', error: context.translations.messages.operationFailed }
  }
}

// A receipt is supporting evidence, not an accounting value. It may be added,
// replaced, or removed after approval/payment without reopening the expense or
// changing its financial audit trail.
export const updateFinanceExpenseReceipt = async (id, payload = {}) => {
  const context = await getContext(payload, UPDATE_PERMISSIONS)

  if (!context.authorized) return { success: false, code: context.code, error: context.error }

  const expenseId = normalizeId(id)
  const receiptUrl = typeof payload?.receipt_url === 'string' ? payload.receipt_url.trim() : ''

  if (!expenseId) return { success: false, code: 'NOT_FOUND', error: context.translations.messages.notFound }

  if (receiptUrl && !RECEIPT_PATH_PATTERN.test(receiptUrl)) {
    return { success: false, code: 'VALIDATION_ERROR', error: context.translations.validation.invalidReceipt }
  }

  try {
    const updated = await prisma.$transaction(async transaction => {
      const current = await transaction.financeexpense.findUnique({
        where: { id: expenseId },
        select: { id: true, voucher_number: true, receipt_url: true }
      })

      if (!current) return null

      const expense = await transaction.financeexpense.update({
        where: { id: expenseId },
        data: { receipt_url: receiptUrl || null },
        select: { id: true, receipt_url: true }
      })

      await transaction.auditlog.create({
        data: {
          user_id: context.session.user.id,
          action: 'FINANCE_EXPENSE_RECEIPT_UPDATED',
          module: 'FINANCE',
          details: {
            expenseId,
            voucherNumber: current.voucher_number,
            previousReceiptUrl: current.receipt_url,
            receiptUrl: expense.receipt_url,
            operation: receiptUrl ? (current.receipt_url ? 'REPLACED' : 'ADDED') : 'REMOVED'
          }
        }
      })

      return expense
    })

    if (!updated) return { success: false, code: 'NOT_FOUND', error: context.translations.messages.notFound }

    revalidateExpensePages()

    return { success: true, data: updated, message: context.translations.messages.receiptUpdated }
  } catch {
    return {
      success: false,
      code: 'EXPENSE_RECEIPT_UPDATE_FAILED',
      error: context.translations.messages.operationFailed
    }
  }
}

const getActiveStaffForUser = userId =>
  prisma.hrmstaff.findFirst({
    where: { user_id: userId, status: { not: 'TERMINATED' } },
    select: { id: true }
  })

const getExpenseApprovalContext = (payload, permissions) => getContext(payload, permissions)

export const approveFinanceExpense = async (id, payload = {}) => {
  // Administrators and Finance Directors can approve any expense; other
  // approvers must have the explicit permission and own the linked project.
  const context = await getExpenseApprovalContext(payload, [])

  if (!context.authorized) return { success: false, code: context.code, error: context.error }
  const expenseId = normalizeId(id)

  try {
    const roleNames = (context.session.user.roles || []).map(role =>
      String(typeof role === 'string' ? role : role?.name || '')
        .trim()
        .toLowerCase()
        .replace(/[\s-]+/g, '_')
    )

    const privileged = hasAdministrativeRole(context.session) || roleNames.includes('finance_director')

    if (!privileged && !hasAnyPermission(context.session, APPROVE_PERMISSIONS)) {
      return { success: false, code: 'FORBIDDEN', error: context.translations.messages.forbidden }
    }

    const [expense, staff] = await Promise.all([
      prisma.financeexpense.findUnique({
        where: { id: expenseId },
        select: {
          id: true,
          approval_status: true,
          project: { select: { project_manager_id: true } }
        }
      }),
      getActiveStaffForUser(context.session.user.id)
    ])

    if (!expense) return { success: false, code: 'NOT_FOUND', error: context.translations.messages.notFound }

    if (expense.project && expense.project.project_manager_id !== staff?.id && !privileged)
      return { success: false, code: 'APPROVAL_FORBIDDEN', error: context.translations.messages.approvalForbidden }

    if (expense.approval_status !== 'PENDING_APPROVAL') {
      return { success: false, code: 'INVALID_TRANSITION', error: context.translations.messages.invalidTransition }
    }

    const approvedAt = new Date()

    await prisma.$transaction([
      prisma.financeexpense.update({
        where: { id: expense.id },
        data: {
          approval_status: 'APPROVED',
          approved_by_id: staff?.id || null,
          approved_at: approvedAt,
          rejection_reason: null
        }
      }),
      prisma.auditlog.create({
        data: {
          user_id: context.session.user.id,
          action: 'FINANCE_EXPENSE_APPROVED',
          module: 'FINANCE',
          details: {
            expenseId: expense.id,
            approvedByStaffId: staff?.id || null,
            approvedByUserId: context.session.user.id,
            approvedAt: approvedAt.toISOString()
          }
        }
      })
    ])

    revalidateExpensePages()

    return { success: true, message: context.translations.messages.approved }
  } catch {
    return { success: false, code: 'EXPENSE_APPROVAL_FAILED', error: context.translations.messages.operationFailed }
  }
}

export const rejectFinanceExpense = async (id, payload = {}) => {
  const context = await getExpenseApprovalContext(payload, REJECT_PERMISSIONS)

  if (!context.authorized) return { success: false, code: context.code, error: context.error }
  const expenseId = normalizeId(id)
  const reason = typeof payload.reason === 'string' ? payload.reason.trim().slice(0, 2000) : ''

  if (!reason) return { success: false, code: 'VALIDATION_ERROR', error: context.translations.validation.required }

  try {
    const [expense, staff] = await Promise.all([
      prisma.financeexpense.findUnique({
        where: { id: expenseId },
        select: {
          id: true,
          approval_status: true
        }
      }),
      getActiveStaffForUser(context.session.user.id)
    ])

    if (!expense) return { success: false, code: 'NOT_FOUND', error: context.translations.messages.notFound }

    if (expense.approval_status !== 'PENDING_APPROVAL') {
      return { success: false, code: 'INVALID_TRANSITION', error: context.translations.messages.invalidTransition }
    }

    await prisma.$transaction([
      prisma.financeexpense.update({
        where: { id: expense.id },
        data: {
          approval_status: 'REJECTED',
          rejection_reason: reason,
          approved_by_id: staff?.id || null,
          approved_at: new Date()
        }
      }),
      prisma.auditlog.create({
        data: {
          user_id: context.session.user.id,
          action: 'FINANCE_EXPENSE_REJECTED',
          module: 'FINANCE',
          details: {
            expenseId: expense.id,
            rejectedByStaffId: staff?.id || null,
            rejectedByUserId: context.session.user.id,
            reason
          }
        }
      })
    ])

    revalidateExpensePages()

    return { success: true, message: context.translations.messages.rejected }
  } catch {
    return { success: false, code: 'EXPENSE_REJECTION_FAILED', error: context.translations.messages.operationFailed }
  }
}

export const markFinanceExpensePaid = async (id, payload = {}) => {
  const context = await getContext(payload, PAY_PERMISSIONS)

  if (!context.authorized) return { success: false, code: context.code, error: context.error }
  const expenseId = normalizeId(id)
  const paymentMethodId = normalizeId(payload.payment_method_id?.id || payload.payment_method_id)

  try {
    const [expense, paymentMethod, processor] = await Promise.all([
      prisma.financeexpense.findUnique({
        where: { id: expenseId },
        select: {
          id: true,
          project_id: true,
          vendor_payee: true,
          details: true,
          approval_status: true,
          sub_total: true,
          amount_base: true,
          currency: true,
          exchange_rate: true,
          expense_date: true
        }
      }),
      prisma.option.findFirst({
        where: { id: paymentMethodId, category: 'PAYMENT_METHOD', is_active: true },
        select: { id: true, label: true, value: true }
      }),
      getActiveStaffForUser(context.session.user.id)
    ])

    if (!expense) return { success: false, code: 'NOT_FOUND', error: context.translations.messages.notFound }

    if (!paymentMethod) {
      return { success: false, code: 'INVALID_RELATION', error: context.translations.validation.invalidRelation }
    }

    if (expense.approval_status !== 'APPROVED') {
      return { success: false, code: 'INVALID_TRANSITION', error: context.translations.messages.invalidTransition }
    }

    const paidAt = new Date()
    const entryDate = expense.expense_date

    await prisma.$transaction(async transaction => {
      await transaction.financeexpense.update({
        where: { id: expense.id },
        data: {
          approval_status: 'PAID',
          payment_method_id: paymentMethod.id,
          processed_by_id: processor?.id || null,
          paid_at: paidAt
        }
      })

      await postBalancedJournal(transaction, {
        sourceType: 'EXPENSE_PAYMENT',
        sourceId: expense.id,
        currency: expense.currency,
        exchangeRate: expense.exchange_rate,
        entryDate,
        description: `${expense.vendor_payee}: ${expense.details}`,
        postedByUserId: context.session.user.id,
        lines: [
          {
            expenseId: expense.id,
            accountCode: expense.project_id ? 'EXPENSE-PROJECT' : 'EXPENSE-OVERHEAD',
            debitAmount: expense.sub_total,
            debitBase: expense.amount_base,
            description: `${expense.vendor_payee}: ${expense.details}`
          },
          {
            accountCode: cashAccountCode(paymentMethod),
            creditAmount: expense.sub_total,
            creditBase: expense.amount_base,
            description: `Expense payment via ${paymentMethod.label}`
          }
        ]
      })

      await transaction.auditlog.create({
        data: {
          user_id: context.session.user.id,
          action: 'FINANCE_EXPENSE_PAID',
          module: 'FINANCE',
          details: {
            expenseId: expense.id,
            processedByStaffId: processor?.id || null,
            paymentMethod: paymentMethod.label,
            paidAt: paidAt.toISOString(),
            debitBaseAfn: expense.amount_base.toString()
          }
        }
      })
    })

    revalidateExpensePages()

    return { success: true, message: context.translations.messages.paid }
  } catch (error) {
    if (error?.code === 'P2002') {
      return { success: false, code: 'ALREADY_POSTED', error: context.translations.messages.invalidTransition }
    }

    return { success: false, code: 'EXPENSE_PAYMENT_FAILED', error: context.translations.messages.operationFailed }
  }
}

export const reverseFinanceExpense = async (id, payload = {}) => {
  const context = await getContext(payload, REVERSE_PERMISSIONS)

  if (!context.authorized) return { success: false, code: context.code, error: context.error }
  const reason = typeof payload.reason === 'string' ? payload.reason.trim().slice(0, 2000) : ''
  const refundDate = parseFilterDate(payload.refund_date)
  const paymentMethodId = normalizeId(payload.payment_method_id)

  if (!reason) return { success: false, code: 'VALIDATION_ERROR', error: context.translations.validation.required }

  if (!refundDate || !paymentMethodId || refundDate > toUtcDateOnly(new Date())) {
    return { success: false, code: 'VALIDATION_ERROR', error: context.translations.validation.invalidRefund }
  }

  try {
    const reversal = await prisma.$transaction(async transaction => {
      const expense = await transaction.financeexpense.findUnique({
        where: { id: normalizeId(id) },
        select: {
          id: true,
          voucher_number: true,
          approval_status: true,
          project_id: true,
          vendor_payee: true,
          details: true,
          expense_type_id: true,
          sub_total: true,
          currency: true,
          exchange_rate: true,
          amount_base: true,
          inventory_movement_id: true,
          paid_at: true,
          reversal: { select: { id: true } }
        }
      })

      if (!expense || expense.approval_status !== 'PAID' || expense.reversal) throw new Error('NOT_REVERSIBLE')
      if (expense.inventory_movement_id) throw new Error('INVENTORY_ALLOCATION_LOCKED')
      if (expense.paid_at && refundDate < toUtcDateOnly(expense.paid_at)) throw new Error('INVALID_REFUND_DATE')

      const paymentMethod = await transaction.option.findFirst({
        where: { id: paymentMethodId, category: 'PAYMENT_METHOD', is_active: true },
        select: { id: true, value: true, label: true }
      })

      if (!paymentMethod) throw new Error('PAYMENT_METHOD_REQUIRED')
      const postedAt = new Date()

      const reversal = await transaction.financeexpense.create({
        data: {
          voucher_number: await buildExpenseVoucherNumber(transaction),
          reversal_of_id: expense.id,
          reversal_reason: reason,
          is_reversal: true,
          project_id: expense.project_id,
          vendor_payee: expense.vendor_payee,
          approval_status: 'REVERSED',
          approved_at: postedAt,
          paid_at: postedAt,
          payment_method_id: paymentMethod.id,
          expense_date: refundDate,
          details: expense.details,
          expense_type_id: expense.expense_type_id,
          quantity: 1,
          unit_price: expense.sub_total.negated(),
          sub_total: expense.sub_total.negated(),
          currency: expense.currency,
          exchange_rate: expense.exchange_rate,
          amount_base: expense.amount_base.negated()
        },
        select: { id: true, voucher_number: true }
      })

      const originalJournal = await transaction.generalledgerjournal.findFirst({
        where: { source_type: 'EXPENSE_PAYMENT', source_id: expense.id },
        select: { id: true },
        orderBy: { created_at: 'desc' }
      })

      await postBalancedJournal(transaction, {
        sourceType: 'EXPENSE_REFUND',
        sourceId: reversal.id,
        currency: expense.currency,
        exchangeRate: expense.exchange_rate,
        entryDate: refundDate,
        description: `Expense refund: ${reason}`,
        postedByUserId: context.session.user.id,
        reversalOfJournalId: originalJournal?.id || null,
        lines: [
          {
            expenseId: reversal.id,
            accountCode: cashAccountCode(paymentMethod),
            debitAmount: expense.sub_total,
            debitBase: expense.amount_base,
            description: `Expense refund via ${paymentMethod.label}`
          },
          {
            accountCode: expense.project_id ? 'EXPENSE-PROJECT' : 'EXPENSE-OVERHEAD',
            creditAmount: expense.sub_total,
            creditBase: expense.amount_base,
            description: `Expense refund: ${reason}`
          }
        ]
      })
      await transaction.financeexpense.update({ where: { id: expense.id }, data: { approval_status: 'REVERSED' } })
      await transaction.auditlog.create({
        data: {
          user_id: context.session.user.id,
          action: 'FINANCE_EXPENSE_REFUNDED',
          module: 'FINANCE',
          details: {
            expenseId: expense.id,
            originalVoucherNumber: expense.voucher_number,
            reversalExpenseId: reversal.id,
            refundVoucherNumber: reversal.voucher_number,
            reason,
            refundDate: refundDate.toISOString(),
            paymentMethodId: paymentMethod.id,
            paymentMethod: paymentMethod.label,
            refundedAmount: expense.sub_total.toFixed(2),
            currency: expense.currency
          }
        }
      })

      return reversal
    })

    revalidateExpensePages()

    return { success: true, data: reversal, message: context.translations.messages.refunded }
  } catch (error) {
    if (error?.message === 'INVENTORY_ALLOCATION_LOCKED') {
      return { success: false, code: 'INVENTORY_ALLOCATION_LOCKED', error: context.translations.messages.locked }
    }

    if (['INVALID_REFUND_DATE', 'PAYMENT_METHOD_REQUIRED', 'NOT_REVERSIBLE'].includes(error?.message)) {
      return { success: false, code: error.message, error: context.translations.validation.invalidRefund }
    }

    return { success: false, code: 'EXPENSE_REVERSAL_FAILED', error: context.translations.messages.operationFailed }
  }
}

export const deleteFinanceExpense = async (id, payload = {}) => {
  const context = await getContext(payload, DELETE_PERMISSIONS)

  if (!context.authorized) return { success: false, code: context.code, error: context.error }

  const expenseId = normalizeId(id)

  try {
    const expense = await prisma.financeexpense.findUnique({
      where: { id: expenseId },
      select: {
        id: true,
        approval_status: true,
        details: true,
        project_id: true,
        receipt_url: true,
        sub_total: true,
        currency: true
      }
    })

    if (!expense) return { success: false, code: 'NOT_FOUND', error: context.translations.messages.notFound }

    if (!['PENDING_APPROVAL', 'REJECTED'].includes(expense.approval_status)) {
      return { success: false, code: 'EXPENSE_LOCKED', error: context.translations.messages.locked }
    }

    await prisma.$transaction([
      prisma.financeexpense.delete({ where: { id: expense.id } }),
      prisma.auditlog.create({
        data: {
          user_id: context.session.user.id,
          action: 'FINANCE_EXPENSE_DELETED',
          module: 'FINANCE',
          details: {
            expenseId: expense.id,
            details: expense.details.slice(0, 191),
            projectId: expense.project_id,
            receiptUrl: expense.receipt_url,
            subTotal: expense.sub_total.toString(),
            currency: expense.currency
          }
        }
      })
    ])

    revalidateExpensePages()

    return { success: true, message: context.translations.messages.deleted }
  } catch {
    return { success: false, code: 'EXPENSE_DELETE_FAILED', error: context.translations.messages.operationFailed }
  }
}
