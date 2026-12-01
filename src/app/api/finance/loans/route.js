import { Prisma } from '@prisma/client'
import { safeParse } from 'valibot'

import { getFinanceLoanDictionary } from '@/data/dictionaries/financeLoan'
import { authorizeAction } from '@/libs/actionAuthorization'
import {
  ACTIVE_LOAN_VALUES,
  getLoanSetup,
  getLoanBalanceBreakdown,
  LOAN_CREATE_PERMISSIONS,
  LOAN_READ_PERMISSIONS,
  loanPayload,
  loanSelect,
  nextLoanNumber,
  normalizeLoan,
  redactLoanForViewer,
  normalizeLoanStatusOption,
  optionSelect,
  prepareLoanData,
  staffSelect
} from '@/libs/financeLoans'
import { prisma } from '@/libs/prisma'
import { withSequentialNumberRetry } from '@/libs/sequentialNumbers'
import { createFinanceLoanSchema } from '@/schemas/financeLoan'
import {
  SYSTEM_BASE_CURRENCY,
  convertToBaseCurrency,
  roundMoney,
  sumBaseAtLockedRatesToUsd,
  toFiniteNumber
} from '@/utils/formatCurrency'
import { hasPermission } from '@/utils/rbac'

const MAX_PAGE_SIZE = 100
const localeFrom = value => (['en', 'fa', 'ps'].includes(value) ? value : 'en')
const errorResponse = (error, status, code) => Response.json({ success: false, error, code }, { status })

const contextFor = async (locale, permissions) => {
  const [authorization, dictionary] = await Promise.all([
    authorizeAction(permissions),
    Promise.resolve(getFinanceLoanDictionary(locale))
  ])

  return { authorization, dictionary }
}

export async function GET(request) {
  const params = request.nextUrl.searchParams
  const locale = localeFrom(params.get('locale'))
  const { authorization, dictionary } = await contextFor(locale, LOAN_READ_PERMISSIONS)

  if (!authorization.authorized)
    return errorResponse(
      authorization.code === 'FORBIDDEN' ? dictionary.messages.forbidden : dictionary.messages.unauthenticated,
      authorization.code === 'FORBIDDEN' ? 403 : 401,
      authorization.code
    )

  const search = (params.get('search') || '').trim()
  const statusId = params.get('status_id') || ''
  const loanType = ['STAFF', 'CORPORATE'].includes(params.get('loan_type')) ? params.get('loan_type') : ''
  const page = Math.max(1, Number.parseInt(params.get('page') || '1', 10) || 1)
  const limit = Math.min(MAX_PAGE_SIZE, Math.max(1, Number.parseInt(params.get('limit') || '10', 10) || 10))

  const where = {
    ...(statusId && { status_id: statusId }),
    ...(loanType && { loan_type: loanType }),
    ...(search && {
      OR: [
        { loan_number: { contains: search } },
        { entity_name: { contains: search } },
        {
          staff: {
            is: {
              OR: [
                { first_name: { contains: search } },
                { last_name: { contains: search } },
                { email: { contains: search } }
              ]
            }
          }
        }
      ]
    })
  }

  try {
    const now = new Date()
    const monthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1))
    const monthEnd = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1))

    const [loans, totalCount, summaryRows, monthlyRepayments, statuses, paymentMethods, staff, setup] =
      await Promise.all([
        prisma.financeloan.findMany({
          where,
          select: loanSelect,
          orderBy: { created_at: 'desc' },
          skip: (page - 1) * limit,
          take: limit
        }),
        prisma.financeloan.count({ where }),
        prisma.financeloan.findMany({
          where,
          select: {
            staff_id: true,
            loan_type: true,
            auto_deduct: true,
            repayment_start_date: true,
            total_amount: true,
            monthly_deduction: true,
            repaid_amount: true,
            remaining_balance: true,
            amount_base: true,
            currency: true,
            exchange_rate: true,
            status: { select: { value: true } },
            staff: { select: { status: true } },
            repayment_schedule: {
              select: {
                due_date: true,
                principal_amount: true,
                interest_amount: true,
                payment_amount: true
              },
              orderBy: { installment_number: 'asc' }
            }
          }
        }),
        prisma.loanrepayment.findMany({
          where: { repayment_date: { gte: monthStart, lt: monthEnd }, loan: { is: where } },
          select: { amount_base: true, exchange_rate: true, loan: { select: { loan_type: true } } }
        }),
        prisma.option.findMany({
          where: { category: 'LOAN_STATUS', is_active: true },
          select: optionSelect,
          orderBy: [{ sort_order: 'asc' }, { label: 'asc' }]
        }),
        prisma.option.findMany({
          where: { category: 'PAYMENT_METHOD', value: { in: ['CASH', 'BANK_TRANSFER'] }, is_active: true },
          select: optionSelect,
          orderBy: [{ sort_order: 'asc' }, { label: 'asc' }]
        }),
        prisma.hrmstaff.findMany({
          where: { status: 'ACTIVE' },
          select: staffSelect,
          orderBy: [{ first_name: 'asc' }, { last_name: 'asc' }],
          take: 500
        }),
        getLoanSetup()
      ])

    const activeStaffIds = new Set()

    const summary = summaryRows.reduce(
      (totals, loan) => {
        const toBase = amount => convertToBaseCurrency(amount, loan.currency, loan.exchange_rate, SYSTEM_BASE_CURRENCY)
        const toUsd = amount => convertToBaseCurrency(amount, loan.currency, loan.exchange_rate, 'USD')

        if (ACTIVE_LOAN_VALUES.includes(loan.status.value)) {
          if (loan.loan_type === 'STAFF') {
            totals.staffReceivables += toBase(loan.remaining_balance)
            totals.staffReceivablesUsd += toUsd(loan.remaining_balance)
            if (loan.staff_id) activeStaffIds.add(loan.staff_id)

            if (loan.auto_deduct && (!loan.repayment_start_date || loan.repayment_start_date < monthEnd)) {
              if (loan.staff?.status === 'ACTIVE') {
                const recovery = Math.min(toFiniteNumber(loan.monthly_deduction), toFiniteNumber(loan.remaining_balance))

                totals.payrollRecovery += toBase(recovery)
                totals.payrollRecoveryUsd += toUsd(recovery)
              }
            }
          } else {
            const balances = getLoanBalanceBreakdown(loan)

            totals.corporatePrincipalOutstanding += toBase(balances.principalOutstanding)
            totals.corporatePrincipalOutstandingUsd += toUsd(balances.principalOutstanding)
            totals.corporateFutureInterest += toBase(balances.futureInterest)
            totals.corporateFutureInterestUsd += toUsd(balances.futureInterest)
            totals.monthlyDebtObligation += balances.installments
              .filter(item => item.due_date >= monthStart && item.due_date < monthEnd)
              .reduce((total, item) => total + toBase(item.outstandingPayment), 0)
            totals.monthlyDebtObligationUsd += balances.installments
              .filter(item => item.due_date >= monthStart && item.due_date < monthEnd)
              .reduce((total, item) => total + toUsd(item.outstandingPayment), 0)
          }
        }

        return totals
      },
      {
        staffReceivables: 0,
        staffReceivablesUsd: 0,
        corporatePrincipalOutstanding: 0,
        corporatePrincipalOutstandingUsd: 0,
        corporateFutureInterest: 0,
        corporateFutureInterestUsd: 0,
        payrollRecovery: 0,
        payrollRecoveryUsd: 0,
        activeStaffBorrowers: 0,
        staffRecoveredThisMonth: monthlyRepayments
          .filter(item => item.loan.loan_type === 'STAFF')
          .reduce((total, item) => total + toFiniteNumber(item.amount_base), 0),
        staffRecoveredThisMonthUsd: sumBaseAtLockedRatesToUsd(
          monthlyRepayments.filter(item => item.loan.loan_type === 'STAFF')
        ),
        corporatePaidThisMonth: monthlyRepayments
          .filter(item => item.loan.loan_type === 'CORPORATE')
          .reduce((total, item) => total + toFiniteNumber(item.amount_base), 0),
        corporatePaidThisMonthUsd: sumBaseAtLockedRatesToUsd(
          monthlyRepayments.filter(item => item.loan.loan_type === 'CORPORATE')
        ),
        monthlyDebtObligationUsd: 0,
        monthlyDebtObligation: 0
      }
    )

    summary.activeStaffBorrowers = activeStaffIds.size

    Object.keys(summary).forEach(key => {
      if (['activeStaffBorrowers'].includes(key)) return

      summary[key] = roundMoney(summary[key])
    })

    const canViewAmounts =
      hasPermission(authorization.session, 'finance:read') ||
      hasPermission(authorization.session, 'finance_loan_amounts:read')

    const visibleSummary = canViewAmounts
      ? summary
      : Object.fromEntries(Object.keys(summary).map(key => [key, key === 'activeStaffBorrowers' ? summary[key] : null]))

    return Response.json({
      success: true,
      data: {
        loans: loans
          .map(normalizeLoan)
          .map(loan => redactLoanForViewer(loan, authorization.session))
          .filter(Boolean),
        totalCount,
        page,
        summary: visibleSummary,
        options: {
          statuses: statuses.map(normalizeLoanStatusOption),
          paymentMethods,
          staff: staff.map(item => ({ ...item, full_name: `${item.first_name} ${item.last_name}`.trim() })),
          baseCurrency: SYSTEM_BASE_CURRENCY,
          exchangeRate: setup.usd_afn_exchange_rate || '65.0000'
        }
      }
    })
  } catch {
    return errorResponse(dictionary.messages.loadFailed, 500, 'LOANS_LOAD_FAILED')
  }
}

export async function POST(request) {
  let payload

  try {
    payload = await request.json()
  } catch {
    return errorResponse('Invalid request body.', 400, 'INVALID_REQUEST')
  }

  const locale = localeFrom(payload?.locale)
  const { authorization, dictionary } = await contextFor(locale, LOAN_CREATE_PERMISSIONS)

  if (!authorization.authorized)
    return errorResponse(
      authorization.code === 'FORBIDDEN' ? dictionary.messages.forbidden : dictionary.messages.unauthenticated,
      authorization.code === 'FORBIDDEN' ? 403 : 401,
      authorization.code
    )

  try {
    const setup = await getLoanSetup()
    const validation = safeParse(createFinanceLoanSchema(dictionary.validation), loanPayload(payload, setup))

    if (!validation.success) return errorResponse(validation.issues[0]?.message, 400, 'VALIDATION_ERROR')

    const prepared = await prepareLoanData(validation.output, dictionary.validation, setup)

    if (!prepared.success) return errorResponse(prepared.error, 400, 'VALIDATION_ERROR')

    const initialStatusValue = 'REQUESTED'

    const status = await prisma.option.findFirst({
      where: { category: 'LOAN_STATUS', value: initialStatusValue, is_active: true },
      select: { id: true }
    })

    if (!status) return errorResponse(dictionary.messages.invalidRelation, 409, 'STATUS_NOT_CONFIGURED')

    const created = await withSequentialNumberRetry(() =>
      prisma.$transaction(
        async transaction => {
          const loanNumber = await nextLoanNumber(transaction, validation.output.loan_type)

          const loan = await transaction.financeloan.create({
            data: {
              ...prepared.data,
              loan_number: loanNumber,
              status_id: status.id,
              ...(prepared.schedule.length && {
                repayment_schedule: {
                  create: prepared.schedule.map(item => ({
                    ...item,
                    opening_principal: new Prisma.Decimal(item.opening_principal),
                    principal_amount: new Prisma.Decimal(item.principal_amount),
                    interest_amount: new Prisma.Decimal(item.interest_amount),
                    payment_amount: new Prisma.Decimal(item.payment_amount),
                    remaining_principal: new Prisma.Decimal(item.remaining_principal)
                  }))
                }
              })
            },
            select: loanSelect
          })

          await transaction.auditlog.create({
            data: {
              user_id: authorization.session.user.id,
              action: 'FINANCE_LOAN_REQUESTED',
              module: 'FINANCE',
              details: {
                loanId: loan.id,
                loanNumber,
                executedByUserId: authorization.session.user.id,
                executedByName: authorization.session.user.name || null,
                executedByEmail: authorization.session.user.email || null,
                initialStatus: initialStatusValue,
                fundingPaymentMethodId: loan.funding_payment_method_id || null
              }
            }
          })

          return loan
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable }
      )
    )

    return Response.json(
      { success: true, data: normalizeLoan(created), message: dictionary.messages.created },
      { status: 201 }
    )
  } catch {
    return errorResponse(dictionary.messages.operationFailed, 500, 'LOAN_CREATE_FAILED')
  }
}
