import 'server-only'

import sanitizeHtml from 'sanitize-html'

import { Prisma } from '@prisma/client'

import { SYSTEM_STATUS_VALUES } from '@/data/systemStatuses'
import { getCompanySetupRecord } from '@/libs/companySetup'
import { cashAccountCode, postBalancedJournal, postReversingJournal } from '@/libs/generalLedger'
import { ACTIVE_LOAN_STATUSES } from '@/libs/financialStatuses'
import { prisma } from '@/libs/prisma'
import { serializeData } from '@/libs/serialize'
import { nextSequentialNumber } from '@/libs/sequentialNumbers'
import { toUtcDateOnly } from '@/utils/contractDuration'
import {
  SYSTEM_BASE_CURRENCY,
  convertAfnToUsd,
  convertToBaseCurrency,
  normalizeToAfn,
  roundMoney,
  subtractMoney,
  toFiniteNumber
} from '@/utils/formatCurrency'
import { formatLedgerText } from '@/utils/ledgerDisplay'
import { calculateAmortizationSchedule } from '@/utils/loanCalculations'
import { hasPermission } from '@/utils/rbac'

export const LOAN_READ_PERMISSIONS = [
  'finance_loan:read',
  'finance_loan_staff:read',
  'finance_loan_corporate:read',
  'finance_loan_amounts:read',
  'finance_loan_repayment_schedule:read'
]
export const LOAN_CREATE_PERMISSIONS = ['finance_loan:create']
export const LOAN_UPDATE_PERMISSIONS = ['finance_loan:update']
export const LOAN_STATUS_PERMISSIONS = ['finance_loan:change_status']
export const LOAN_APPROVE_PERMISSIONS = ['finance_loan:approve_disburse']
export const LOAN_REPAY_PERMISSIONS = ['finance_loan:repay']
export const LOAN_DELETE_PERMISSIONS = ['finance_loan:delete']
export const ACTIVE_LOAN_VALUES = ACTIVE_LOAN_STATUSES
export const LOAN_STATUS_VALUES = SYSTEM_STATUS_VALUES.LOAN_STATUS
export const LOAN_REPAYMENT_SOURCES = ['SALARY_DEDUCTION', 'MANUAL_CASH', 'MANUAL_BANK', 'LEGACY_MIGRATION', 'REVERSAL']
export const LOAN_CASH_PAYMENT_METHOD_VALUES = ['CASH', 'BANK_TRANSFER']

const LOAN_TRANSITIONS = {
  // Approval activates a loan immediately. APPROVED remains only to support
  // records created before this simplified workflow.
  REQUESTED: ['ACTIVE', 'REJECTED', 'CANCELLED'],
  APPROVED: ['ACTIVE', 'CANCELLED'],
  ACTIVE: ['CANCELLED'],
  PAID_OFF: [],
  REPAID: [],
  REJECTED: [],
  CANCELLED: []
}

export class LoanLedgerError extends Error {
  constructor(code, message, details = {}) {
    super(message)
    this.name = 'LoanLedgerError'
    this.code = code
    Object.assign(this, details)
  }
}

export const optionSelect = { id: true, label: true, value: true, color_code: true, is_default: true, is_active: true }
export const staffSelect = {
  id: true,
  first_name: true,
  last_name: true,
  profile_image: true,
  email: true,
  position: true,
  user: { select: { image: true } }
}

export const loanSelect = {
  id: true,
  staff_id: true,
  loan_type: true,
  entity_name: true,
  lender_type: true,
  loan_number: true,
  total_amount: true,
  monthly_deduction: true,
  repaid_amount: true,
  remaining_balance: true,
  status_id: true,
  issue_date: true,
  repayment_start_date: true,
  auto_deduct: true,
  annual_interest_rate: true,
  tenure_months: true,
  reason: true,
  approved_by_id: true,
  funding_payment_method_id: true,
  created_at: true,
  updated_at: true,
  amount_base: true,
  currency: true,
  exchange_rate: true,
  fx_snapshot_at: true,
  staff: { select: staffSelect },
  approved_by: { select: staffSelect },
  funding_payment_method: { select: optionSelect },
  status: { select: optionSelect },
  repayments: {
    select: {
      id: true,
      amount: true,
      repayment_date: true,
      source: true,
      reference_id: true,
      currency: true,
      exchange_rate: true,
      fx_snapshot_at: true,
      amount_base: true,
      notes: true,
      created_at: true,
      reversal_of_id: true,
      payment_method: { select: optionSelect },
      reversal: { select: { id: true, repayment_date: true } },
      reversal_of: { select: { id: true, repayment_date: true } }
    },
    orderBy: { created_at: 'desc' },
    take: 100
  },
  repayment_schedule: {
    orderBy: { installment_number: 'asc' }
  }
}

const iso = value => value?.toISOString() || null
const numberString = (value, scale = 2) => (value == null ? null : toFiniteNumber(value).toFixed(scale))
const fullName = staff => `${staff?.first_name || ''} ${staff?.last_name || ''}`.trim()
const normalizeStaff = staff => (staff ? { ...staff, full_name: fullName(staff) } : null)

export const getLoanBalanceBreakdown = loan => {
  const totalAmount = Math.max(0, toFiniteNumber(loan?.total_amount))
  const repaidAmount = Math.max(0, toFiniteNumber(loan?.repaid_amount))
  const schedule = Array.isArray(loan?.repayment_schedule) ? loan.repayment_schedule : []

  if (loan?.loan_type !== 'CORPORATE' || !schedule.length) {
    const principalOutstanding = Math.max(0, toFiniteNumber(loan?.remaining_balance))

    return {
      principalOutstanding,
      futureInterest: 0,
      contractualOutstanding: principalOutstanding,
      installments: []
    }
  }

  let unallocated = repaidAmount
  let principalPaid = 0
  let interestPaid = 0

  const installments = schedule.map(item => {
    const paymentAmount = Math.max(0, toFiniteNumber(item.payment_amount))
    const interestAmount = Math.max(0, toFiniteNumber(item.interest_amount))
    const principalAmount = Math.max(0, toFiniteNumber(item.principal_amount))
    const applied = Math.min(unallocated, paymentAmount)
    const appliedInterest = Math.min(applied, interestAmount)
    const appliedPrincipal = Math.min(principalAmount, Math.max(0, subtractMoney(applied, appliedInterest)))

    unallocated = Math.max(0, subtractMoney(unallocated, applied))
    principalPaid = roundMoney(principalPaid + appliedPrincipal)
    interestPaid = roundMoney(interestPaid + appliedInterest)

    return {
      ...item,
      applied,
      appliedPrincipal,
      appliedInterest,
      outstandingPayment: Math.max(0, subtractMoney(paymentAmount, applied)),
      settled: paymentAmount - applied <= 0.005
    }
  })

  const scheduledPrincipal = schedule.reduce(
    (total, item) => total + Math.max(0, toFiniteNumber(item.principal_amount)),
    0
  )

  const scheduledInterest = schedule.reduce(
    (total, item) => total + Math.max(0, toFiniteNumber(item.interest_amount)),
    0
  )

  const principalOutstanding = Math.max(0, subtractMoney(scheduledPrincipal || totalAmount, principalPaid))
  const futureInterest = Math.max(0, subtractMoney(scheduledInterest, interestPaid))

  return {
    principalOutstanding: roundMoney(principalOutstanding),
    futureInterest: roundMoney(futureInterest),
    contractualOutstanding: roundMoney(principalOutstanding + futureInterest),
    installments
  }
}

export const normalizeLoanStatusOption = status =>
  status && ['PAID_OFF', 'REPAID'].includes(status.value) ? { ...status, label: 'Fully Paid' } : status

export const normalizeLoan = loan => {
  const balances = getLoanBalanceBreakdown(loan)

  return serializeData({
    ...loan,
    total_amount: numberString(loan.total_amount),
    monthly_deduction: numberString(loan.monthly_deduction),
    repaid_amount: numberString(loan.repaid_amount),
    remaining_balance: numberString(loan.remaining_balance),
    principal_outstanding: numberString(balances.principalOutstanding),
    future_interest: numberString(balances.futureInterest),
    contractual_outstanding: numberString(balances.contractualOutstanding),
    amount_base: numberString(loan.amount_base),
    amount_usd: numberString(convertAfnToUsd(loan.amount_base, loan.exchange_rate)),
    monthly_deduction_usd: numberString(
      convertAfnToUsd(normalizeToAfn(loan.monthly_deduction, loan.currency, loan.exchange_rate), loan.exchange_rate)
    ),
    repaid_amount_usd: numberString(
      convertAfnToUsd(normalizeToAfn(loan.repaid_amount, loan.currency, loan.exchange_rate), loan.exchange_rate)
    ),
    remaining_balance_usd: numberString(
      convertAfnToUsd(normalizeToAfn(loan.remaining_balance, loan.currency, loan.exchange_rate), loan.exchange_rate)
    ),
    exchange_rate: numberString(loan.exchange_rate, 4),
    annual_interest_rate: numberString(loan.annual_interest_rate, 4),
    fx_snapshot_at: iso(loan.fx_snapshot_at),
    issue_date: iso(loan.issue_date),
    repayment_start_date: iso(loan.repayment_start_date),
    created_at: iso(loan.created_at),
    updated_at: iso(loan.updated_at),
    staff: normalizeStaff(loan.staff),
    approved_by: normalizeStaff(loan.approved_by),
    funding_payment_method: loan.funding_payment_method,
    status: normalizeLoanStatusOption(loan.status),
    repayment_schedule: (loan.repayment_schedule || []).map(item => ({
      ...item,
      due_date: iso(item.due_date),
      paid_at: iso(item.paid_at),
      created_at: iso(item.created_at),
      opening_principal: numberString(item.opening_principal),
      principal_amount: numberString(item.principal_amount),
      interest_amount: numberString(item.interest_amount),
      payment_amount: numberString(item.payment_amount),
      remaining_principal: numberString(item.remaining_principal)
    })),
    repayments: (loan.repayments || []).map(repayment => ({
      ...repayment,
      amount: numberString(repayment.amount),
      amount_base: numberString(repayment.amount_base),
      exchange_rate: numberString(repayment.exchange_rate, 4),
      fx_snapshot_at: iso(repayment.fx_snapshot_at),
      repayment_date: iso(repayment.repayment_date),
      created_at: iso(repayment.created_at),
      reversal_of_id: repayment.reversal_of_id || null,
      notes: formatLedgerText(repayment.notes)
    }))
  })
}

export const redactLoanForViewer = (loan, session) => {
  const normalized = { ...loan }

  const canViewAmounts = hasPermission(session, 'finance:read') || hasPermission(session, 'finance_loan_amounts:read')

  const canViewSchedule =
    hasPermission(session, 'finance:read') || hasPermission(session, 'finance_loan_repayment_schedule:read')

  const canViewStaffLoans = hasPermission(session, 'finance:read') || hasPermission(session, 'finance_loan_staff:read')

  const canViewCorporateLoans =
    hasPermission(session, 'finance:read') || hasPermission(session, 'finance_loan_corporate:read')

  if (
    (normalized.loan_type === 'STAFF' && !canViewStaffLoans) ||
    (normalized.loan_type === 'CORPORATE' && !canViewCorporateLoans)
  ) {
    return null
  }

  if (!canViewAmounts) {
    ;[
      'total_amount',
      'monthly_deduction',
      'repaid_amount',
      'remaining_balance',
      'principal_outstanding',
      'future_interest',
      'contractual_outstanding',
      'amount_base',
      'amount_usd',
      'monthly_deduction_usd',
      'repaid_amount_usd',
      'remaining_balance_usd',
      'exchange_rate',
      'annual_interest_rate',
      'currency'
    ].forEach(key => (normalized[key] = null))
    normalized.repayments = []
  }

  if (!canViewSchedule) normalized.repayment_schedule = []

  return normalized
}

export const cleanLoanText = value => sanitizeHtml(value || '', { allowedTags: [], allowedAttributes: {} }).trim()

export const loanPayload = (payload, setup) => ({
  loan_type: payload?.loan_type || 'STAFF',
  staff_id: payload?.staff_id || '',
  entity_name: payload?.entity_name || '',
  lender_type: payload?.lender_type || 'BANK',
  total_amount: String(payload?.total_amount ?? ''),
  monthly_deduction: String(payload?.monthly_deduction || '1'),
  currency: payload?.currency || SYSTEM_BASE_CURRENCY,
  exchange_rate: String(payload?.exchange_rate || setup.usd_afn_exchange_rate || ''),
  issue_date: payload?.issue_date || '',
  repayment_start_date: payload?.repayment_start_date || payload?.issue_date || '',
  auto_deduct: Boolean(payload?.auto_deduct),
  annual_interest_rate: String(payload?.annual_interest_rate ?? '0'),
  tenure_months: String(payload?.tenure_months ?? '1'),
  funding_payment_method_id: payload?.funding_payment_method_id || '',
  reason: payload?.reason || ''
})

export const prepareLoanData = async (values, messages, setup, current = null) => {
  const staffId = values.loan_type === 'STAFF' ? values.staff_id : ''
  const entityName = values.loan_type === 'STAFF' ? '' : cleanLoanText(values.entity_name)

  if (values.loan_type === 'STAFF' && !staffId) return { success: false, error: messages.staffRequired }
  if (values.loan_type !== 'STAFF' && !entityName) return { success: false, error: messages.entityRequired }

  const staff = staffId
    ? await prisma.hrmstaff.findFirst({ where: { id: staffId, status: 'ACTIVE' }, select: { id: true } })
    : null

  if (staffId && !staff) return { success: false, error: messages.staffRequired }

  const fundingPaymentMethodId = values.loan_type === 'CORPORATE' ? values.funding_payment_method_id : ''

  const fundingPaymentMethod = fundingPaymentMethodId
    ? await prisma.option.findFirst({
        where: {
          id: fundingPaymentMethodId,
          category: 'PAYMENT_METHOD',
          value: { in: LOAN_CASH_PAYMENT_METHOD_VALUES },
          is_active: true
        },
        select: { id: true }
      })
    : null

  if (values.loan_type === 'CORPORATE' && !fundingPaymentMethod)
    return { success: false, error: messages.paymentMethodRequired || messages.invalidRelation }

  const totalAmount = toFiniteNumber(values.total_amount)
  const monthlyDeduction = toFiniteNumber(values.monthly_deduction)
  const exchangeRate = toFiniteNumber(values.exchange_rate)
  const annualInterestRate = toFiniteNumber(values.annual_interest_rate)
  const tenureMonths = Math.trunc(toFiniteNumber(values.tenure_months))

  if (values.loan_type === 'STAFF' && monthlyDeduction > totalAmount)
    return { success: false, error: messages.monthlyTooHigh }

  const issueDate = toUtcDateOnly(values.issue_date)
  const repaymentStartDate = toUtcDateOnly(values.repayment_start_date || values.issue_date)

  if (!issueDate || !repaymentStartDate || exchangeRate <= 0 || annualInterestRate < 0 || tenureMonths < 1)
    return { success: false, error: messages.rateInvalid }

  if (repaymentStartDate < issueDate) return { success: false, error: messages.repaymentStartBeforeIssue }

  const schedule =
    values.loan_type === 'CORPORATE'
      ? calculateAmortizationSchedule({
          principal: totalAmount,
          annualInterestRate,
          tenureMonths,
          issueDate,
          repaymentStartDate
        })
      : []

  const scheduledMonthlyPayment = schedule[0]?.payment_amount || monthlyDeduction

  const repaidAmount = current ? toFiniteNumber(current.repaid_amount) : 0

  if (
    current &&
    repaidAmount > 0.005 &&
    (Math.abs(totalAmount - toFiniteNumber(current.total_amount)) > 0.005 || values.currency !== current.currency)
  ) {
    return { success: false, error: messages.repaymentLocked || messages.amountInvalid }
  }

  if (totalAmount + 0.005 < repaidAmount) return { success: false, error: messages.amountInvalid }

  // Preserve the locked rate for an already-posted currency, but use the
  // validated rate supplied for a new loan (or a pre-repayment currency change).
  // Falling back to the setup rate here silently discarded the entered quote.
  const termsAreLocked = current && current.status?.value !== 'REQUESTED'

  const effectiveExchangeRate =
    termsAreLocked && current.currency === values.currency ? toFiniteNumber(current.exchange_rate) : exchangeRate

  const contractualBalance =
    values.loan_type === 'CORPORATE'
      ? schedule.reduce((sum, installment) => sum + toFiniteNumber(installment.payment_amount), 0)
      : totalAmount

  const remainingBalance = Math.max(0, subtractMoney(contractualBalance, repaidAmount))

  return {
    success: true,
    data: {
      staff_id: staffId || null,
      loan_type: values.loan_type,
      entity_name: entityName || null,
      lender_type: values.loan_type === 'CORPORATE' ? values.lender_type : null,
      funding_payment_method_id: fundingPaymentMethod?.id || null,
      total_amount: new Prisma.Decimal(totalAmount),
      monthly_deduction: new Prisma.Decimal(scheduledMonthlyPayment),
      repaid_amount: new Prisma.Decimal(repaidAmount),
      remaining_balance: new Prisma.Decimal(remainingBalance),
      issue_date: issueDate,
      repayment_start_date: repaymentStartDate,
      auto_deduct: values.loan_type === 'STAFF' && values.auto_deduct,
      annual_interest_rate: new Prisma.Decimal(values.loan_type === 'CORPORATE' ? annualInterestRate : 0),
      tenure_months: values.loan_type === 'CORPORATE' ? tenureMonths : null,
      reason: cleanLoanText(values.reason) || null,
      amount_base: new Prisma.Decimal(
        convertToBaseCurrency(totalAmount, values.currency, effectiveExchangeRate, SYSTEM_BASE_CURRENCY)
      ),
      currency: values.currency,
      exchange_rate: new Prisma.Decimal(effectiveExchangeRate)
    },
    schedule
  }
}

const requireCashPaymentMethod = paymentMethod => {
  if (!paymentMethod || !LOAN_CASH_PAYMENT_METHOD_VALUES.includes(paymentMethod.value)) {
    throw new LoanLedgerError('PAYMENT_METHOD_REQUIRED', 'Select a valid cash wallet or bank account.')
  }
}

const createLoanLedgerLines = async (
  transaction,
  {
    loan,
    repaymentId = null,
    entryDate,
    exchangeRate = loan.exchange_rate,
    postedByUserId,
    sourceType = repaymentId ? 'LOAN_REPAYMENT' : 'LOAN',
    reversalOfJournalId = null,
    lines
  }
) => {
  await postBalancedJournal(transaction, {
    sourceType,
    sourceId: repaymentId || loan.id,
    currency: loan.currency,
    exchangeRate,
    entryDate,
    description: lines[0]?.description || `Loan journal: ${loan.loan_number}`,
    postedByUserId,
    reversalOfJournalId,
    loanId: loan.id,
    loanRepaymentId: repaymentId,
    lines: lines.map(line => ({
      accountCode: line.accountCode,
      debitAmount: line.entryType === 'DEBIT' ? line.amount : 0,
      creditAmount: line.entryType === 'CREDIT' ? line.amount : 0,
      debitBase: line.debitBase,
      creditBase: line.creditBase,
      description: line.description
    }))
  })
}

export const postLoanFundingLedgerEntries = async (transaction, { loan, paymentMethod, postedByUserId }) => {
  requireCashPaymentMethod(paymentMethod)

  const amount = toFiniteNumber(loan.total_amount)
  const amountBase = toFiniteNumber(loan.amount_base)
  const cashAccount = cashAccountCode(paymentMethod)
  const isStaffLoan = loan.loan_type === 'STAFF'
  const counterAccount = isStaffLoan ? 'LOAN-STAFF-RECEIVABLE' : 'LOAN-CORPORATE-LIABILITY'
  const cashDirection = isStaffLoan ? 'CREDIT' : 'DEBIT'
  const counterDirection = isStaffLoan ? 'DEBIT' : 'CREDIT'
  const directionText = isStaffLoan ? 'Staff loan approved' : 'Company liability approved'

  await createLoanLedgerLines(transaction, {
    loan,
    entryDate: loan.issue_date,
    postedByUserId,
    sourceType: 'LOAN_FUNDING',
    lines: [
      {
        accountCode: counterAccount,
        entryType: counterDirection,
        amount,
        debitBase: counterDirection === 'DEBIT' ? amountBase : 0,
        creditBase: counterDirection === 'CREDIT' ? amountBase : 0,
        description: `${directionText}: ${loan.loan_number}`
      },
      {
        accountCode: cashAccount,
        entryType: cashDirection,
        amount,
        debitBase: cashDirection === 'DEBIT' ? amountBase : 0,
        creditBase: cashDirection === 'CREDIT' ? amountBase : 0,
        description: `${directionText} via ${paymentMethod.label}: ${loan.loan_number}`
      }
    ]
  })
}

export const postLoanCancellationLedgerEntries = async (
  transaction,
  { loan, paymentMethod, postedByUserId, reason, cancellationDate = new Date() }
) => {
  requireCashPaymentMethod(paymentMethod)

  const amount = toFiniteNumber(loan.total_amount)
  const amountBase = toFiniteNumber(loan.amount_base)
  const cashAccount = cashAccountCode(paymentMethod)
  const isStaffLoan = loan.loan_type === 'STAFF'
  const counterAccount = isStaffLoan ? 'LOAN-STAFF-RECEIVABLE' : 'LOAN-CORPORATE-LIABILITY'
  const cashDirection = isStaffLoan ? 'DEBIT' : 'CREDIT'
  const counterDirection = isStaffLoan ? 'CREDIT' : 'DEBIT'

  const fundingJournal = await transaction.generalledgerjournal.findFirst({
    where: { source_type: 'LOAN_FUNDING', source_id: loan.id },
    select: { id: true },
    orderBy: { created_at: 'desc' }
  })

  await createLoanLedgerLines(transaction, {
    loan,
    entryDate: cancellationDate,
    postedByUserId,
    sourceType: 'LOAN_CANCELLATION',
    reversalOfJournalId: fundingJournal?.id || null,
    lines: [
      {
        accountCode: counterAccount,
        entryType: counterDirection,
        amount,
        debitBase: counterDirection === 'DEBIT' ? amountBase : 0,
        creditBase: counterDirection === 'CREDIT' ? amountBase : 0,
        description: `Loan cancellation reversal: ${loan.loan_number}${reason ? ` — ${reason}` : ''}`
      },
      {
        accountCode: cashAccount,
        entryType: cashDirection,
        amount,
        debitBase: cashDirection === 'DEBIT' ? amountBase : 0,
        creditBase: cashDirection === 'CREDIT' ? amountBase : 0,
        description: `Loan cancellation cash reversal via ${paymentMethod.label}: ${loan.loan_number}`
      }
    ]
  })
}

const postLoanRepaymentLedgerEntries = async (
  transaction,
  { loan, repayment, principalAmount, interestAmount, paymentMethod, postedByUserId }
) => {
  if (repayment.source === 'LEGACY_MIGRATION') return

  const principal = roundMoney(principalAmount)
  const principalBase = roundMoney(normalizeToAfn(principal, loan.currency, repayment.exchange_rate))

  if (repayment.source === 'SALARY_DEDUCTION') {
    await createLoanLedgerLines(transaction, {
      loan,
      repaymentId: repayment.id,
      entryDate: repayment.repayment_date,
      exchangeRate: repayment.exchange_rate,
      postedByUserId,
      lines: [
        {
          accountCode: 'PAYROLL-SETTLEMENT',
          entryType: 'DEBIT',
          amount: principal,
          debitBase: principalBase,
          creditBase: 0,
          description: `Payroll loan recovery: ${loan.loan_number}`
        },
        {
          accountCode: 'LOAN-STAFF-RECEIVABLE',
          entryType: 'CREDIT',
          amount: principal,
          debitBase: 0,
          creditBase: principalBase,
          description: `Payroll loan recovery: ${loan.loan_number}`
        }
      ]
    })

    return
  }

  requireCashPaymentMethod(paymentMethod)

  const paidAmount = toFiniteNumber(repayment.amount)
  const paidBase = toFiniteNumber(repayment.amount_base)
  const cashAccount = cashAccountCode(paymentMethod)
  const isStaffLoan = loan.loan_type === 'STAFF'
  const counterAccount = isStaffLoan ? 'LOAN-STAFF-RECEIVABLE' : 'LOAN-CORPORATE-LIABILITY'
  const cashDirection = isStaffLoan ? 'DEBIT' : 'CREDIT'
  const counterDirection = isStaffLoan ? 'CREDIT' : 'DEBIT'
  const flowText = isStaffLoan ? 'Staff loan repayment received' : 'Company loan repayment paid'

  // Interest is posted by the caller as a separate balanced expense journal.
  // This journal therefore contains only the principal settlement.
  const cashAmount = isStaffLoan ? paidAmount : principal
  const cashBase = isStaffLoan ? paidBase : principalBase

  await createLoanLedgerLines(transaction, {
    loan,
    repaymentId: repayment.id,
    entryDate: repayment.repayment_date,
    exchangeRate: repayment.exchange_rate,
    postedByUserId,
    lines: [
      {
        accountCode: counterAccount,
        entryType: counterDirection,
        amount: principal,
        debitBase: counterDirection === 'DEBIT' ? principalBase : 0,
        creditBase: counterDirection === 'CREDIT' ? principalBase : 0,
        description: `${flowText} — principal: ${loan.loan_number}`
      },
      {
        accountCode: cashAccount,
        entryType: cashDirection,
        amount: cashAmount,
        debitBase: cashDirection === 'DEBIT' ? cashBase : 0,
        creditBase: cashDirection === 'CREDIT' ? cashBase : 0,
        description: `${flowText} via ${paymentMethod.label}: ${loan.loan_number}`
      }
    ]
  })

  // Corporate interest is posted as an expense by the repayment endpoint.
  void interestAmount
}

export const applyLoanStatusTransition = async (transaction, { loanId, nextStatusValue, approvedById = null }) => {
  const loan = await transaction.financeloan.findUnique({
    where: { id: loanId },
    select: {
      id: true,
      remaining_balance: true,
      repaid_amount: true,
      total_amount: true,
      currency: true,
      exchange_rate: true,
      fx_snapshot_at: true,
      status: { select: { value: true } },
      _count: { select: { repayments: true } }
    }
  })

  if (!loan) throw new LoanLedgerError('LOAN_NOT_FOUND', 'Loan not found.')

  const currentStatus = loan.status.value

  if (!LOAN_STATUS_VALUES.includes(nextStatusValue)) {
    throw new LoanLedgerError('INVALID_LOAN_STATUS', 'Invalid loan status.')
  }

  if (currentStatus === nextStatusValue) return loan

  if (['PAID_OFF', 'REPAID'].includes(nextStatusValue)) {
    if (toFiniteNumber(loan.remaining_balance) > 0.005) {
      throw new LoanLedgerError('LOAN_BALANCE_REMAINING', 'A loan with an outstanding balance cannot be marked repaid.')
    }
  } else if (
    currentStatus === 'ACTIVE' &&
    nextStatusValue === 'CANCELLED' &&
    (loan._count.repayments > 0 || toFiniteNumber(loan.repaid_amount) > 0)
  ) {
    throw new LoanLedgerError('LOAN_CANCELLATION_BLOCKED', 'A loan with recorded repayments cannot be cancelled.')
  } else if (!(LOAN_TRANSITIONS[currentStatus] || []).includes(nextStatusValue)) {
    throw new LoanLedgerError(
      'INVALID_LOAN_TRANSITION',
      `Cannot move a loan from ${currentStatus} to ${nextStatusValue}.`
    )
  }

  const nextStatus = await transaction.option.findUnique({
    where: { category_value: { category: 'LOAN_STATUS', value: nextStatusValue } },
    select: { id: true }
  })

  if (!nextStatus) throw new LoanLedgerError('LOAN_STATUS_NOT_CONFIGURED', 'Loan statuses are not configured.')

  const shouldSnapshot = ['APPROVED', 'ACTIVE'].includes(nextStatusValue) && !loan.fx_snapshot_at

  const snapshotRate = shouldSnapshot ? toFiniteNumber(loan.exchange_rate) : null

  const snapshotAt = shouldSnapshot ? new Date() : null

  return transaction.financeloan.update({
    where: { id: loanId },
    data: {
      status_id: nextStatus.id,
      ...(shouldSnapshot
        ? {
            exchange_rate: new Prisma.Decimal(snapshotRate),
            amount_base: new Prisma.Decimal(normalizeToAfn(loan.total_amount, loan.currency, snapshotRate)),
            fx_snapshot_at: snapshotAt
          }
        : {}),
      ...(['APPROVED', 'ACTIVE'].includes(nextStatusValue) && approvedById ? { approved_by_id: approvedById } : {})
    },
    select: loanSelect
  })
}

const allocateCorporateRepayments = (schedule, totalPaid) => {
  let unallocated = Math.max(0, roundMoney(totalPaid))
  let principalPaid = 0
  let interestPaid = 0

  const installments = schedule.map(item => {
    const paymentAmount = toFiniteNumber(item.payment_amount)
    const interestAmount = toFiniteNumber(item.interest_amount)
    const principalAmount = toFiniteNumber(item.principal_amount)
    const applied = Math.min(unallocated, paymentAmount)
    const appliedInterest = Math.min(applied, interestAmount)
    const appliedPrincipal = Math.min(principalAmount, Math.max(0, subtractMoney(applied, appliedInterest)))

    unallocated = Math.max(0, subtractMoney(unallocated, applied))
    principalPaid = roundMoney(principalPaid + appliedPrincipal)
    interestPaid = roundMoney(interestPaid + appliedInterest)

    return {
      ...item,
      applied,
      appliedPrincipal,
      appliedInterest,
      settled: paymentAmount - applied <= 0.005
    }
  })

  return { installments, principalPaid, interestPaid, unallocated }
}

const syncCorporateRepaymentSchedule = async (transaction, { installments, asOfDate, paidAt }) => {
  for (const installment of installments) {
    const protectedStatus = ['WAIVED', 'CANCELLED'].includes(installment.status)

    const nextStatus = protectedStatus
      ? installment.status
      : installment.settled
        ? 'PAID'
        : installment.applied > 0.005
          ? 'PARTIALLY_PAID'
          : installment.due_date < asOfDate
            ? 'OVERDUE'
            : 'SCHEDULED'

    await transaction.loanrepaymentschedule.update({
      where: { id: installment.id },
      data: {
        status: nextStatus,
        paid_at: nextStatus === 'PAID' ? installment.paid_at || paidAt : null
      }
    })
  }
}

export const applyLoanRepayment = async (
  transaction,
  {
    loanId,
    amount,
    source,
    repaymentDate,
    paymentMethodId = null,
    referenceId = null,
    createdByUserId = null,
    notes = null,
    baseCurrency = SYSTEM_BASE_CURRENCY,
    fxSnapshotRate = null,
    fxSnapshotAt = new Date()
  }
) => {
  if (!LOAN_REPAYMENT_SOURCES.includes(source)) {
    throw new LoanLedgerError('INVALID_REPAYMENT_SOURCE', 'Invalid loan repayment source.')
  }

  const loan = await transaction.financeloan.findUnique({
    where: { id: loanId },
    select: {
      id: true,
      loan_number: true,
      loan_type: true,
      total_amount: true,
      repaid_amount: true,
      remaining_balance: true,
      issue_date: true,
      currency: true,
      exchange_rate: true,
      status: { select: { value: true } },
      repayment_schedule: { orderBy: { installment_number: 'asc' } }
    }
  })

  if (!loan) throw new LoanLedgerError('LOAN_NOT_FOUND', 'Loan not found.')

  const postingRate = toFiniteNumber(fxSnapshotRate || loan.exchange_rate)

  if (!ACTIVE_LOAN_VALUES.includes(loan.status.value)) {
    throw new LoanLedgerError('LOAN_NOT_ACTIVE', 'Only approved or active loans can receive repayments.')
  }

  const normalizedReference = cleanLoanText(referenceId)

  if (normalizedReference) {
    const duplicate = await transaction.loanrepayment.findFirst({
      where: {
        loan_id: loan.id,
        source: { in: ['MANUAL_CASH', 'MANUAL_BANK'] },
        reference_id: normalizedReference
      },
      select: { id: true }
    })

    if (duplicate) {
      throw new LoanLedgerError('DUPLICATE_REPAYMENT_REFERENCE', 'This repayment reference has already been posted.')
    }
  }

  let paymentMethod = null

  if (paymentMethodId) {
    paymentMethod = await transaction.option.findFirst({
      where: { id: paymentMethodId, category: 'PAYMENT_METHOD', is_active: true },
      select: { id: true, label: true, value: true }
    })

    if (!paymentMethod) throw new LoanLedgerError('INVALID_PAYMENT_METHOD', 'Invalid repayment payment method.')
  }

  if (['MANUAL_CASH', 'MANUAL_BANK'].includes(source) && !paymentMethod) {
    throw new LoanLedgerError('PAYMENT_METHOD_REQUIRED', 'Select a valid cash wallet or bank account.')
  }

  const ledgerTotal = await transaction.loanrepayment.aggregate({
    where: { loan_id: loan.id },
    _sum: { amount: true }
  })

  let authoritativeRepaid = toFiniteNumber(ledgerTotal._sum.amount)
  const legacyRepaid = toFiniteNumber(loan.repaid_amount)

  if (legacyRepaid - authoritativeRepaid > 0.005) {
    const legacyAmount = subtractMoney(legacyRepaid, authoritativeRepaid)

    await transaction.loanrepayment.create({
      data: {
        loan_id: loan.id,
        amount: new Prisma.Decimal(legacyAmount),
        repayment_date: loan.issue_date,
        source: 'LEGACY_MIGRATION',
        reference_id: `legacy-${loan.id}`,
        currency: loan.currency,
        exchange_rate: loan.exchange_rate,
        fx_snapshot_at: loan.issue_date,
        amount_base: new Prisma.Decimal(normalizeToAfn(legacyAmount, loan.currency, loan.exchange_rate)),
        notes: 'Opening repayment balance migrated from the legacy aggregate.'
      }
    })
    authoritativeRepaid = legacyRepaid
  }

  const principalAmount = toFiniteNumber(loan.total_amount)
  const isCorporate = loan.loan_type === 'CORPORATE' && loan.repayment_schedule.length > 0

  const contractualAmount = isCorporate
    ? loan.repayment_schedule.reduce((sum, installment) => sum + toFiniteNumber(installment.payment_amount), 0)
    : principalAmount

  const outstanding = Math.max(0, subtractMoney(contractualAmount, authoritativeRepaid))
  const requestedAmount = roundMoney(amount)

  if (outstanding <= 0.005) throw new LoanLedgerError('LOAN_ALREADY_REPAID', 'The loan is already repaid.')
  if (requestedAmount <= 0) throw new LoanLedgerError('INVALID_REPAYMENT_AMOUNT', 'Repayment amount must be positive.')

  if (requestedAmount - outstanding > 0.005) {
    throw new LoanLedgerError('LOAN_OVERPAYMENT', 'Repayment exceeds the outstanding loan balance.', {
      remainingBalance: outstanding,
      currency: loan.currency
    })
  }

  const today = toUtcDateOnly(new Date())

  if (
    !repaymentDate ||
    Number.isNaN(repaymentDate.getTime()) ||
    repaymentDate < loan.issue_date ||
    repaymentDate > today
  ) {
    throw new LoanLedgerError('INVALID_REPAYMENT_DATE', 'Repayment date must be between the loan issue date and today.')
  }

  const appliedAmount = roundMoney(Math.min(requestedAmount, outstanding))
  const nextRepaid = Math.min(contractualAmount, roundMoney(authoritativeRepaid + appliedAmount))
  const nextRemaining = Math.max(0, subtractMoney(contractualAmount, nextRepaid))

  const beforeAllocation = isCorporate
    ? allocateCorporateRepayments(loan.repayment_schedule, authoritativeRepaid)
    : { principalPaid: authoritativeRepaid, interestPaid: 0, installments: [] }

  const afterAllocation = isCorporate
    ? allocateCorporateRepayments(loan.repayment_schedule, nextRepaid)
    : { principalPaid: nextRepaid, interestPaid: 0, installments: [] }

  const appliedPrincipal = roundMoney(afterAllocation.principalPaid - beforeAllocation.principalPaid)
  const appliedInterest = roundMoney(afterAllocation.interestPaid - beforeAllocation.interestPaid)

  const paidOffStatus =
    nextRemaining <= 0.005
      ? await transaction.option.upsert({
          where: { category_value: { category: 'LOAN_STATUS', value: 'PAID_OFF' } },
          update: { label: 'Fully Paid', color_code: 'success', is_active: true },
          create: {
            category: 'LOAN_STATUS',
            label: 'Fully Paid',
            value: 'PAID_OFF',
            color_code: 'success',
            sort_order: 4,
            is_active: true
          },
          select: { id: true }
        })
      : null

  if (nextRemaining <= 0.005 && !paidOffStatus) {
    throw new LoanLedgerError('LOAN_STATUS_NOT_CONFIGURED', 'Repaid loan status is not configured.')
  }

  const repayment = await transaction.loanrepayment.create({
    data: {
      loan_id: loan.id,
      amount: new Prisma.Decimal(appliedAmount),
      repayment_date: repaymentDate,
      payment_method_id: paymentMethodId,
      source,
      reference_id: normalizedReference || null,
      currency: loan.currency,
      exchange_rate: new Prisma.Decimal(postingRate),
      fx_snapshot_at: fxSnapshotAt,
      amount_base: new Prisma.Decimal(normalizeToAfn(appliedAmount, loan.currency, postingRate)),
      created_by_user_id: createdByUserId,
      notes:
        cleanLoanText(
          [
            notes,
            isCorporate
              ? `Principal ${appliedPrincipal.toFixed(2)}; interest ${appliedInterest.toFixed(2)} ${loan.currency}`
              : null
          ]
            .filter(Boolean)
            .join(' | ')
        ) || null
    }
  })

  await postLoanRepaymentLedgerEntries(transaction, {
    loan,
    repayment,
    principalAmount: appliedPrincipal,
    interestAmount: appliedInterest,
    paymentMethod,
    postedByUserId: createdByUserId
  })

  await syncCorporateRepaymentSchedule(transaction, {
    installments: afterAllocation.installments,
    asOfDate: today,
    paidAt: repaymentDate
  })

  const updatedLoan = await transaction.financeloan.update({
    where: { id: loan.id },
    data: {
      repaid_amount: new Prisma.Decimal(nextRepaid),
      remaining_balance: new Prisma.Decimal(nextRemaining),
      ...(paidOffStatus ? { status_id: paidOffStatus.id } : {})
    },
    select: loanSelect
  })

  return {
    loan: updatedLoan,
    repayment,
    appliedAmount,
    principalAmount: appliedPrincipal,
    interestAmount: appliedInterest,
    remainingBalance: nextRemaining
  }
}

export const reverseManualLoanRepayment = async (
  transaction,
  { loanId, repaymentId, reversalDate, reason, createdByUserId }
) => {
  const normalizedReason = cleanLoanText(reason)
  const today = toUtcDateOnly(new Date())

  if (!normalizedReason) throw new LoanLedgerError('REVERSAL_REASON_REQUIRED', 'A reversal reason is required.')

  if (!reversalDate || Number.isNaN(reversalDate.getTime()) || reversalDate > today) {
    throw new LoanLedgerError('INVALID_REVERSAL_DATE', 'Select a valid reversal date.')
  }

  const original = await transaction.loanrepayment.findFirst({
    where: { id: repaymentId, loan_id: loanId },
    select: {
      id: true,
      loan_id: true,
      amount: true,
      repayment_date: true,
      payment_method_id: true,
      source: true,
      reference_id: true,
      currency: true,
      exchange_rate: true,
      fx_snapshot_at: true,
      amount_base: true,
      reversal: { select: { id: true } },
      loan: {
        select: {
          id: true,
          loan_number: true,
          loan_type: true,
          total_amount: true,
          repaid_amount: true,
          remaining_balance: true,
          currency: true,
          exchange_rate: true,
          status: { select: { value: true } },
          repayment_schedule: { orderBy: { installment_number: 'asc' } }
        }
      }
    }
  })

  if (!original) throw new LoanLedgerError('REPAYMENT_NOT_FOUND', 'Loan repayment not found.')

  if (!['MANUAL_CASH', 'MANUAL_BANK'].includes(original.source) || toFiniteNumber(original.amount) <= 0) {
    throw new LoanLedgerError('REPAYMENT_NOT_REVERSIBLE', 'Only posted manual repayments can be reversed.')
  }

  if (original.reversal)
    throw new LoanLedgerError('REPAYMENT_ALREADY_REVERSED', 'This repayment has already been reversed.')

  if (!['ACTIVE', 'PAID_OFF', 'REPAID'].includes(original.loan.status.value)) {
    throw new LoanLedgerError(
      'REPAYMENT_NOT_REVERSIBLE',
      'This repayment cannot be reversed in the current loan state.'
    )
  }

  if (reversalDate < original.repayment_date) {
    throw new LoanLedgerError('INVALID_REVERSAL_DATE', 'The reversal date cannot be before the repayment date.')
  }

  const latestPositiveRepayment = await transaction.loanrepayment.findFirst({
    where: {
      loan_id: loanId,
      amount: { gt: 0 },
      source: { in: ['MANUAL_CASH', 'MANUAL_BANK', 'SALARY_DEDUCTION'] }
    },
    select: { id: true },
    orderBy: [{ repayment_date: 'desc' }, { created_at: 'desc' }]
  })

  if (latestPositiveRepayment?.id !== original.id) {
    throw new LoanLedgerError(
      'REPAYMENT_REVERSAL_ORDER',
      'Only the latest posted repayment can be reversed. Reverse later repayments first.'
    )
  }

  const originalJournals = await transaction.generalledgerjournal.findMany({
    where: { entries: { some: { loan_repayment_id: original.id } } },
    select: { id: true, entries: { select: { expense_id: true } } },
    orderBy: { created_at: 'asc' }
  })

  const expenseIds = [
    ...new Set(originalJournals.flatMap(journal => journal.entries.map(entry => entry.expense_id).filter(Boolean)))
  ]

  const interestExpenses = expenseIds.length
    ? await transaction.financeexpense.findMany({
        where: { id: { in: expenseIds } },
        select: {
          id: true,
          voucher_number: true,
          vendor_payee: true,
          project_id: true,
          expense_type_id: true,
          quantity: true,
          unit_price: true,
          sub_total: true,
          currency: true,
          exchange_rate: true,
          amount_base: true,
          payment_method_id: true,
          reversal: { select: { id: true } }
        }
      })
    : []

  if (interestExpenses.some(expense => expense.reversal)) {
    throw new LoanLedgerError('REPAYMENT_ALREADY_REVERSED', 'The interest component has already been reversed.')
  }

  const reversalRepayment = await transaction.loanrepayment.create({
    data: {
      loan_id: original.loan_id,
      amount: original.amount.negated(),
      repayment_date: reversalDate,
      payment_method_id: original.payment_method_id,
      source: 'REVERSAL',
      reference_id: original.id,
      reversal_of_id: original.id,
      currency: original.currency,
      exchange_rate: original.exchange_rate,
      fx_snapshot_at: new Date(),
      amount_base: original.amount_base.negated(),
      created_by_user_id: createdByUserId,
      notes: `Reversal of repayment ${original.id}: ${normalizedReason}`
    },
    select: { id: true }
  })

  const reversalExpenseByOriginalId = new Map()

  for (const expense of interestExpenses) {
    const reversalExpense = await transaction.financeexpense.create({
      data: {
        voucher_number: `REV-LI-${expense.id.slice(-12).toUpperCase()}`,
        reversal_of_id: expense.id,
        reversal_reason: normalizedReason,
        is_reversal: true,
        project_id: expense.project_id,
        vendor_payee: expense.vendor_payee,
        approval_status: 'REVERSED',
        approved_at: reversalDate,
        paid_at: reversalDate,
        payment_method_id: expense.payment_method_id,
        expense_date: reversalDate,
        details: `Loan interest reversal for repayment ${original.id}: ${normalizedReason}`,
        expense_type_id: expense.expense_type_id,
        quantity: expense.quantity,
        unit_price: expense.unit_price.negated(),
        sub_total: expense.sub_total.negated(),
        currency: expense.currency,
        exchange_rate: expense.exchange_rate,
        amount_base: expense.amount_base.negated()
      },
      select: { id: true }
    })

    await transaction.financeexpense.update({ where: { id: expense.id }, data: { approval_status: 'REVERSED' } })
    reversalExpenseByOriginalId.set(expense.id, reversalExpense.id)
  }

  for (const journal of originalJournals) {
    const originalExpenseId = journal.entries.find(entry => entry.expense_id)?.expense_id || null

    await postReversingJournal(transaction, {
      sourceJournalId: journal.id,
      sourceType: 'LOAN_REPAYMENT_REVERSAL',
      sourceId: reversalRepayment.id,
      entryDate: reversalDate,
      description: `Loan repayment reversal: ${original.loan.loan_number} — ${normalizedReason}`,
      postedByUserId: createdByUserId,
      loanId,
      loanRepaymentId: reversalRepayment.id,
      expenseId: originalExpenseId ? reversalExpenseByOriginalId.get(originalExpenseId) || null : null
    })
  }

  const isCorporate = original.loan.loan_type === 'CORPORATE' && original.loan.repayment_schedule.length > 0

  const contractualAmount = isCorporate
    ? original.loan.repayment_schedule.reduce((sum, installment) => sum + toFiniteNumber(installment.payment_amount), 0)
    : toFiniteNumber(original.loan.total_amount)

  const nextRepaid = Math.max(0, subtractMoney(original.loan.repaid_amount, original.amount))
  const nextRemaining = Math.min(contractualAmount, Math.max(0, subtractMoney(contractualAmount, nextRepaid)))

  const nextAllocation = isCorporate
    ? allocateCorporateRepayments(original.loan.repayment_schedule, nextRepaid)
    : { installments: [] }

  await syncCorporateRepaymentSchedule(transaction, {
    installments: nextAllocation.installments,
    asOfDate: today,
    paidAt: null
  })

  const activeStatus = await transaction.option.findUnique({
    where: { category_value: { category: 'LOAN_STATUS', value: 'ACTIVE' } },
    select: { id: true }
  })

  if (!activeStatus) throw new LoanLedgerError('LOAN_STATUS_NOT_CONFIGURED', 'Active loan status is not configured.')

  const updatedLoan = await transaction.financeloan.update({
    where: { id: loanId },
    data: {
      repaid_amount: new Prisma.Decimal(nextRepaid),
      remaining_balance: new Prisma.Decimal(nextRemaining),
      ...(['PAID_OFF', 'REPAID'].includes(original.loan.status.value) ? { status_id: activeStatus.id } : {})
    },
    select: loanSelect
  })

  return {
    loan: updatedLoan,
    reversalRepaymentId: reversalRepayment.id,
    originalRepaymentId: original.id,
    reversedAmount: original.amount.toFixed(2),
    currency: original.currency
  }
}

export const getLoanSetup = getCompanySetupRecord

export const nextLoanNumber = async (client = prisma, loanType = 'STAFF') => {
  const year = new Date().getUTCFullYear()
  const yearSuffix = String(year).slice(-2)

  return nextSequentialNumber(client, 'loan', {
    prefix: loanType === 'CORPORATE' ? `CLN-${yearSuffix}-` : `SLN-${yearSuffix}-`,
    digits: 3
  })
}
