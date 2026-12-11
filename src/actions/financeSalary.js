'use server'

import { revalidatePath } from 'next/cache'

import { Prisma } from '@prisma/client'
import { safeParse } from 'valibot'

import { i18n } from '@/configs/i18n'
import { getFinanceSalaryDictionary } from '@/data/dictionaries/financeSalary'
import { STATUS_GROUPS, WORK_ATTENDANCE_STATUS_VALUES } from '@/data/systemStatuses'
import { authorizeAction } from '@/libs/actionAuthorization'
import { getCompanySetupRecord } from '@/libs/companySetup'
import { ACTIVE_LOAN_STATUSES } from '@/libs/financialStatuses'
import { applyLoanRepayment } from '@/libs/financeLoans'
import { cashAccountCode, postBalancedJournal, postReversingJournal } from '@/libs/generalLedger'
import { prisma } from '@/libs/prisma'
import { serializeData } from '@/libs/serialize'
import { getBrandingSettings } from '@/libs/systemSettings'
import {
  createManualSalarySchema,
  financeSalaryAdjustmentSchema,
  financeSalaryMonthSchema
} from '@/schemas/financeSalary'
import {
  SYSTEM_BASE_CURRENCY,
  convertToBaseCurrency,
  roundMoney,
  subtractMoney,
  effectiveAfnExchangeRate,
  normalizeToAfn,
  sumBaseAtLockedRatesToUsd,
  toFiniteNumber
} from '@/utils/formatCurrency'
import {
  expandHolidayDateKeys,
  getPayrollMonthCalendar,
  getWorkingDaysThroughDate,
  isEarlyPayrollExecution
} from '@/utils/payrollCalendar'
import { hasPermission } from '@/utils/rbac'
import { getDateKeyInTimeZone } from '@/utils/utcDate'

const READ_PERMISSIONS = [
  'finance_salary:read',
  'finance_salary_amounts:read',
  'finance_salary_deductions:read',
  'finance_salary_bank_details:read',
  'payroll_run:read',
  'payroll_employee_amounts:read',
  'payroll_payslip:read_all'
]

const FORM_PERMISSIONS = ['finance_salary:read', 'finance_salary:create', 'finance_salary:update']
const GENERATE_PERMISSIONS = ['finance_salary:generate']
const CREATE_PERMISSIONS = ['finance_salary:create']
const UPDATE_PERMISSIONS = ['finance_salary:update']
const FINALIZE_PERMISSIONS = ['finance_salary:finalize']
const PAY_PERMISSIONS = ['finance_salary:pay']
const REVERSE_PERMISSIONS = ['finance_salary:reverse']
const DELETE_PERMISSIONS = ['finance_salary:delete']
const DEFAULT_PAGE_SIZE = 10
const MAX_PAGE_SIZE = 100
const ACTIVE_LOAN_VALUES = ACTIVE_LOAN_STATUSES
const PAYROLL_LEDGER_ACCOUNT = 'Payroll Expenses'
const PAYROLL_EDITABLE_STATUS = 'DRAFT'
const PAYROLL_LOCKED_STATUSES = STATUS_GROUPS.PAYROLL_LOCKED
const PAYROLL_SETTLEMENT_CONTRACT_STATUSES = ['EXPIRED', 'TERMINATED']

export const repairLegacyPayrollStatuses = async (client = prisma) =>
  client.$executeRaw(Prisma.sql`
    UPDATE financesalary AS salary
    LEFT JOIN financeexpense AS payment
      ON payment.payroll_salary_id = salary.id
    SET salary.status = CASE
      WHEN payment.id IS NOT NULL OR salary.payment_date IS NOT NULL THEN 'PAID'
      ELSE 'DRAFT'
    END
    WHERE salary.status IS NULL
       OR salary.status NOT IN ('DRAFT', 'FINALIZED', 'PAID', 'REVERSED')
  `)

const staffSelect = {
  id: true,
  first_name: true,
  last_name: true,
  profile_image: true,
  email: true,
  phone: true,
  position: true,
  join_date: true,
  termination_date: true,
  salary: true,
  salary_currency: true,
  salary_exchange_rate: true
}

const salarySelect = {
  id: true,
  timesheet_summary: true,
  status: true,
  staff_id: true,
  timesheet_month: true,
  total_month_days: true,
  worked_days: true,
  off_days: true,
  base_salary: true,
  base_daily_rate: true,
  earned_salary: true,
  bonus_amount: true,
  commission_amount: true,
  loan_deduction: true,
  unpaid_leave_days: true,
  unpaid_leave_deduction: true,
  payable_amount: true,
  exchange_rate: true,
  fx_snapshot_at: true,
  loan_status: true,
  payment_date: true,
  processed_by_id: true,
  payment_method_id: true,
  reversal_reason: true,
  payroll_source: true,
  manual_reason: true,
  approved_by_user_id: true,
  created_at: true,
  updated_at: true,
  amount_base: true,
  currency: true,
  needs_recalculation: true,
  staff: { select: staffSelect },
  processed_by: { select: staffSelect },
  approved_by_user: { select: { id: true, name: true, email: true } }
}

const normalizeLocale = locale => (i18n.locales.includes(locale) ? locale : i18n.defaultLocale)
const normalizeId = value => (typeof value === 'string' ? value.trim() : '')
const iso = value => value?.toISOString() || null
const moneyString = (value, scale = 2) => (value == null ? null : toFiniteNumber(value).toFixed(scale))
const fullName = staff => `${staff?.first_name || ''} ${staff?.last_name || ''}`.trim()
const currentPayrollMonth = () => getDateKeyInTimeZone('Asia/Kabul').slice(0, 7)
const isActiveOrFuturePayrollMonth = month => month >= currentPayrollMonth()

const activePayrollPeriodError = translations => ({
  success: false,
  status: 400,
  code: 'ACTIVE_PAYROLL_PERIOD',
  error: translations.messages.activePeriodBlocked
})

const withStaffName = staff =>
  staff
    ? {
        ...staff,
        salary: moneyString(staff.salary),
        salary_exchange_rate: moneyString(staff.salary_exchange_rate, 4),
        full_name: fullName(staff)
      }
    : null

const withUserName = user => (user ? { ...user, full_name: user.name || user.email || null } : null)

const normalizeSalary = salary =>
  serializeData({
    ...salary,
    worked_days: moneyString(salary.worked_days, 1),
    off_days: moneyString(salary.off_days, 1),
    base_salary: moneyString(salary.base_salary),
    base_daily_rate: moneyString(salary.base_daily_rate),
    earned_salary: moneyString(salary.earned_salary),
    bonus_amount: moneyString(salary.bonus_amount),
    commission_amount: moneyString(salary.commission_amount),
    loan_deduction: moneyString(salary.loan_deduction),
    unpaid_leave_days: moneyString(salary.unpaid_leave_days, 1),
    unpaid_leave_deduction: moneyString(salary.unpaid_leave_deduction),
    payable_amount: moneyString(salary.payable_amount),
    exchange_rate: moneyString(salary.exchange_rate, 4),
    fx_snapshot_at: iso(salary.fx_snapshot_at),
    payable_usd: moneyString(
      convertToBaseCurrency(salary.payable_amount, salary.currency, salary.exchange_rate, 'USD')
    ),
    amount_base: moneyString(salary.amount_base),
    payment_date: iso(salary.payment_date),
    payroll_source: salary.payroll_source || 'CONTRACT',
    manual_reason: salary.manual_reason || null,
    created_at: iso(salary.created_at),
    updated_at: iso(salary.updated_at),
    staff: withStaffName(salary.staff),
    processed_by: withStaffName(salary.processed_by),
    approved_by_user: withUserName(salary.approved_by_user)
  })

const redactSalaryForViewer = (salary, session) => {
  const normalized = { ...salary }
  const canViewAmounts = hasPermission(session, 'finance:read') || hasPermission(session, 'finance_salary_amounts:read')

  const canViewDeductions =
    hasPermission(session, 'finance:read') || hasPermission(session, 'finance_salary_deductions:read')

  const canViewPaymentDetails =
    hasPermission(session, 'finance:read') || hasPermission(session, 'finance_salary_bank_details:read')

  if (!canViewAmounts) {
    ;[
      'base_salary',
      'base_daily_rate',
      'earned_salary',
      'bonus_amount',
      'commission_amount',
      'payable_amount',
      'exchange_rate',
      'payable_usd',
      'amount_base',
      'currency'
    ].forEach(key => (normalized[key] = null))
  }

  if (!canViewDeductions) {
    normalized.loan_deduction = null
    normalized.unpaid_leave_deduction = null
    normalized.unpaid_leave_days = null
    normalized.loan_status = null
  }

  if (!canViewPaymentDetails) {
    normalized.payment_method_id = null
    normalized.payment_date = null
  }

  return normalized
}

const getContext = async (payload, permissions) => {
  const locale = normalizeLocale(payload?.locale)
  const translations = getFinanceSalaryDictionary(locale)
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

const revalidateSalaryPages = () => {
  revalidatePath('/[lang]/finance/salary', 'page')
  revalidatePath('/[lang]/finance/loans', 'page')
}

const getMonthRange = getPayrollMonthCalendar

const PAYROLL_STATUS_VALUES = ['DRAFT', 'FINALIZED', 'PAID', 'REVERSED']

const payrollPeriodContractWhere = range => ({
  start_date: { lt: range.end },
  AND: [
    {
      OR: [
        {
          payroll_frozen: false,
          status: { is: { category: 'CONTRACT_STATUS', value: 'ACTIVE' } }
        },
        {
          status: {
            is: { category: 'CONTRACT_STATUS', value: { in: PAYROLL_SETTLEMENT_CONTRACT_STATUSES } }
          }
        }
      ]
    },
    { OR: [{ end_date: null }, { end_date: { gte: range.start } }] },
    { OR: [{ termination_date: null }, { termination_date: { gte: range.start } }] }
  ]
})

const payrollPeriodStaffWhere = range => ({
  join_date: { lt: range.end },
  OR: [{ termination_date: null }, { termination_date: { gte: range.start } }],
  contracts: { some: payrollPeriodContractWhere(range) }
})

const dateKey = date => date.toISOString().slice(0, 10)

const contractEndKey = contract => {
  const dates = [contract?.end_date, contract?.termination_date].filter(Boolean).map(dateKey)

  return dates.length ? dates.sort()[0] : null
}

const payrollCurrencyFor = contract => (contract?.salary_currency === 'USD' ? 'USD' : SYSTEM_BASE_CURRENCY)

/**
 * Assign every payable calendar day to exactly one contract. Where a renewal
 * overlaps its predecessor, the later-starting contract wins from its start
 * date onward. This prevents double pay and lets a salary change take effect
 * on its actual contract date.
 */
const buildContractCoverage = ({ staff, contracts, workingDates }) => {
  const joinKey = dateKey(staff.join_date)
  const terminationKey = staff.termination_date ? dateKey(staff.termination_date) : null
  const orderedContracts = [...contracts].sort((left, right) => right.start_date.getTime() - left.start_date.getTime())

  return workingDates.flatMap(date => {
    const key = dateKey(date)

    if (key < joinKey || (terminationKey && key > terminationKey)) return []

    const contract = orderedContracts.find(candidate => {
      const startKey = dateKey(candidate.start_date)
      const endKey = contractEndKey(candidate)

      return key >= startKey && (!endKey || key <= endKey)
    })

    return contract ? [{ key, date, contract }] : []
  })
}

const roundHalfDay = value => Math.round(toFiniteNumber(value) * 2) / 2

const addLeavePortions = ({ leaves, range, coveredDateKeys, excludedDateKeys = new Set() }) => {
  const portions = new Map()

  for (const leave of leaves) {
    const leaveDates = new Set()

    addLeaveDates(leaveDates, leave, range)
    const perDate = leave.duration_type === 'HALF_DAY' ? 0.5 : 1

    for (const key of leaveDates) {
      if (!coveredDateKeys.has(key) || excludedDateKeys.has(key)) continue

      // A leave request cannot pay or deduct more than one day per date.
      portions.set(key, Math.min(1, Math.max(portions.get(key) || 0, perDate)))

      // A half-day request represents one half-day even if the stored range
      // spans multiple dates because of legacy data.
      if (leave.duration_type === 'HALF_DAY') break
    }
  }

  return portions
}

const addLeaveDates = (target, leave, range) => {
  const start = leave.start_date > range.start ? leave.start_date : range.start
  const monthEnd = new Date(range.end.getTime() - 86_400_000)
  const end = leave.end_date < monthEnd ? leave.end_date : monthEnd

  for (let cursor = new Date(start); cursor <= end; cursor = new Date(cursor.getTime() + 86_400_000)) {
    target.add(dateKey(cursor))
  }
}

const fromBaseCurrency = (amount, currency, exchangeRate, baseCurrency) => {
  const numeric = toFiniteNumber(amount)
  const rate = toFiniteNumber(exchangeRate)

  if (currency === baseCurrency) return numeric
  if (baseCurrency === 'AFN' && currency === 'USD') return rate > 0 ? numeric / rate : 0
  if (baseCurrency === 'USD' && currency === 'AFN') return numeric * rate

  return numeric
}

const convertCurrency = (amount, sourceCurrency, sourceRate, targetCurrency, targetRate, baseCurrency) => {
  const baseAmount = convertToBaseCurrency(amount, sourceCurrency, sourceRate, baseCurrency)

  return fromBaseCurrency(baseAmount, targetCurrency, targetRate, baseCurrency)
}

const calculateSalary = ({
  baseSalary,
  totalDays,
  workedDays,
  unpaidLeaveDays = 0,
  bonusAmount,
  commissionAmount = 0,
  loanDeduction,
  currency,
  exchangeRate,
  baseCurrency
}) => {
  const dailyRate = totalDays > 0 ? baseSalary / totalDays : 0
  const normalizedUnpaidLeaveDays = Math.min(Math.max(0, toFiniteNumber(unpaidLeaveDays)), Math.max(0, totalDays))
  const unpaidLeaveDeduction = roundMoney(dailyRate * normalizedUnpaidLeaveDays)
  const earnedSalary = roundMoney(dailyRate * Math.min(totalDays, Math.max(0, workedDays + normalizedUnpaidLeaveDays)))
  const availableForLoan = Math.max(0, subtractMoney(earnedSalary, unpaidLeaveDeduction))

  const appliedLoanDeduction = roundMoney(Math.min(Math.max(0, toFiniteNumber(loanDeduction)), availableForLoan))

  const grossPay = roundMoney(earnedSalary + bonusAmount + commissionAmount)
  const totalDeductions = roundMoney(appliedLoanDeduction + unpaidLeaveDeduction)
  const payableAmount = Math.max(0, subtractMoney(grossPay, totalDeductions))
  const amountBase = convertToBaseCurrency(payableAmount, currency, exchangeRate, baseCurrency)

  return {
    dailyRate,
    earnedSalary,
    unpaidLeaveDays: normalizedUnpaidLeaveDays,
    unpaidLeaveDeduction,
    loanDeduction: appliedLoanDeduction,
    payableAmount,
    amountBase
  }
}

const getActiveLoans = (client, staffIds, repaymentThrough = null) =>
  client.financeloan.findMany({
    where: {
      staff_id: { in: staffIds },
      loan_type: 'STAFF',
      auto_deduct: true,
      staff: { is: { status: 'ACTIVE' } },
      ...(repaymentThrough && { repayment_start_date: { lte: repaymentThrough } }),
      remaining_balance: { gt: 0 },
      status: { is: { category: 'LOAN_STATUS', value: { in: ACTIVE_LOAN_VALUES }, is_active: true } }
    },
    select: {
      id: true,
      staff_id: true,
      monthly_deduction: true,
      repaid_amount: true,
      remaining_balance: true,
      currency: true,
      exchange_rate: true,
      issue_date: true
    },
    orderBy: [{ issue_date: 'asc' }, { created_at: 'asc' }]
  })

// Forecasts intentionally use the same sources as payroll generation but never
// create a salary row, audit record, ledger entry, or timesheet lock.  Past
// days reflect recorded attendance; remaining covered working days are assumed
// payable unless a known unpaid leave or unpaid holiday applies.
export const getCurrentPayrollForecast = async (payload = {}) => {
  const context = await getContext(payload, READ_PERMISSIONS)

  if (!context.authorized) return { success: false, code: context.code, error: context.error }

  const month = currentPayrollMonth()
  const range = getMonthRange(month)
  const asOfDate = getDateKeyInTimeZone('Asia/Kabul')

  try {
    const [staffMembers, timesheets, approvedLeaves, holidays, setup, contractSnapshots] = await Promise.all([
      prisma.hrmstaff.findMany({
        where: payrollPeriodStaffWhere(range),
        select: staffSelect,
        orderBy: [{ first_name: 'asc' }, { last_name: 'asc' }]
      }),
      prisma.hrmstafftimesheet.findMany({
        where: { date: { gte: range.start, lt: range.end } },
        select: { staff_id: true, date: true, status: true }
      }),
      prisma.hrmstaffleave.findMany({
        where: {
          start_date: { lt: range.end },
          end_date: { gte: range.start },
          status: { is: { category: 'LEAVE_STATUS', value: 'APPROVED' } }
        },
        select: {
          staff_id: true,
          start_date: true,
          end_date: true,
          duration_type: true,
          leave_type: { select: { leave_behavior: true } }
        }
      }),
      prisma.companyholiday.findMany({
        where: { is_active: true, date: { lt: range.end }, end_date: { gte: range.start } },
        select: { date: true, end_date: true, type: true }
      }),
      getCompanySetupRecord(),
      prisma.hrmstaffcontract.findMany({
        where: payrollPeriodContractWhere(range),
        select: {
          id: true,
          staff_id: true,
          contract_number: true,
          start_date: true,
          end_date: true,
          termination_date: true,
          base_salary: true,
          salary_currency: true,
          salary_exchange_rate: true
        },
        orderBy: [{ start_date: 'desc' }, { created_at: 'desc' }]
      })
    ])

    const loans = staffMembers.length
      ? await getActiveLoans(
          prisma,
          staffMembers.map(staff => staff.id),
          range.end
        )
      : []

    const workingDateKeys = new Set(range.workingDates.map(dateKey))

    const paidHolidayDateKeys = new Set(
      expandHolidayDateKeys(
        holidays.filter(holiday => holiday.type !== 'UNPAID'),
        range.start,
        new Date(range.end.getTime() - 86_400_000)
      ).filter(key => workingDateKeys.has(key))
    )

    const unpaidHolidayDateKeys = new Set(
      expandHolidayDateKeys(
        holidays.filter(holiday => holiday.type === 'UNPAID'),
        range.start,
        new Date(range.end.getTime() - 86_400_000)
      ).filter(key => workingDateKeys.has(key))
    )

    const attendanceByStaff = new Map()

    for (const row of timesheets) {
      if (!WORK_ATTENDANCE_STATUS_VALUES.includes(row.status?.toUpperCase())) continue

      const dates = attendanceByStaff.get(row.staff_id) || new Set()

      dates.add(dateKey(row.date))
      attendanceByStaff.set(row.staff_id, dates)
    }

    const paidLeavesByStaff = new Map()
    const unpaidLeavesByStaff = new Map()

    for (const leave of approvedLeaves) {
      const target = leave.leave_type.leave_behavior === 'UNPAID' ? unpaidLeavesByStaff : paidLeavesByStaff

      target.set(leave.staff_id, [...(target.get(leave.staff_id) || []), leave])
    }

    const loansByStaff = new Map()

    for (const loan of loans) {
      loansByStaff.set(loan.staff_id, [...(loansByStaff.get(loan.staff_id) || []), loan])
    }

    const rows = []

    for (const staff of staffMembers) {
      const coverage = buildContractCoverage({
        staff,
        contracts: contractSnapshots.filter(contract => contract.staff_id === staff.id),
        workingDates: range.workingDates
      })

      if (coverage.length === 0) continue

      const latestCoverage = coverage[coverage.length - 1]
      const currency = payrollCurrencyFor(latestCoverage.contract)

      const exchangeRate =
        currency === 'USD'
          ? toFiniteNumber(latestCoverage.contract.salary_exchange_rate) ||
            toFiniteNumber(setup.usd_afn_exchange_rate) ||
            65
          : 1

      const coverageByDate = new Map()

      for (const item of coverage) {
        const contractCurrency = payrollCurrencyFor(item.contract)

        const contractExchangeRate =
          contractCurrency === 'USD'
            ? toFiniteNumber(item.contract.salary_exchange_rate) || toFiniteNumber(setup.usd_afn_exchange_rate) || 65
            : 1

        const nativeDailyRate = toFiniteNumber(item.contract.base_salary) / range.workingDates.length

        coverageByDate.set(item.key, {
          ...item,
          payrollDailyRate: convertCurrency(
            nativeDailyRate,
            contractCurrency,
            contractExchangeRate,
            currency,
            exchangeRate,
            SYSTEM_BASE_CURRENCY
          )
        })
      }

      const coveredDateKeys = new Set(coverageByDate.keys())

      const presentDates = new Set(
        [...(attendanceByStaff.get(staff.id) || new Set())].filter(key => coveredDateKeys.has(key))
      )

      const paidHolidayDates = new Set([...paidHolidayDateKeys].filter(key => coveredDateKeys.has(key)))
      const presentPayableDates = new Set([...presentDates, ...paidHolidayDates])

      const paidLeavePortions = addLeavePortions({
        leaves: paidLeavesByStaff.get(staff.id) || [],
        range,
        coveredDateKeys,
        excludedDateKeys: presentPayableDates
      })

      const unpaidLeavePortions = addLeavePortions({
        leaves: unpaidLeavesByStaff.get(staff.id) || [],
        range,
        coveredDateKeys,
        excludedDateKeys: presentPayableDates
      })

      const accruedPortions = new Map()
      const projectedPortions = new Map()

      for (const key of coveredDateKeys) {
        if (key <= asOfDate) {
          const portion = presentPayableDates.has(key) ? 1 : paidLeavePortions.get(key) || 0

          if (portion > 0) {
            accruedPortions.set(key, portion)
            projectedPortions.set(key, portion)
          }
        } else if (!unpaidHolidayDateKeys.has(key) && !unpaidLeavePortions.has(key)) {
          // Future regular and paid-leave days are projected as payable. Actual
          // attendance will replace this estimate when payroll is generated.
          projectedPortions.set(key, 1)
        }
      }

      const amountFor = portions =>
        roundMoney(
          [...portions.entries()].reduce(
            (total, [key, portion]) => total + toFiniteNumber(coverageByDate.get(key)?.payrollDailyRate) * portion,
            0
          )
        )

      const accruedAmount = amountFor(accruedPortions)
      const projectedEarnings = amountFor(projectedPortions)

      const scheduledLoanDeduction = (loansByStaff.get(staff.id) || []).reduce((total, loan) => {
        const loanAmount = Math.min(toFiniteNumber(loan.monthly_deduction), toFiniteNumber(loan.remaining_balance))

        return (
          total +
          convertCurrency(loanAmount, loan.currency, loan.exchange_rate, currency, exchangeRate, SYSTEM_BASE_CURRENCY)
        )
      }, 0)

      const projectedAmount = Math.max(
        0,
        roundMoney(projectedEarnings - Math.min(scheduledLoanDeduction, projectedEarnings))
      )

      rows.push({
        staff: withStaffName(staff),
        currency,
        accrued_amount: moneyString(accruedAmount),
        projected_amount: moneyString(projectedAmount),
        accrued_base_amount: moneyString(
          convertToBaseCurrency(accruedAmount, currency, exchangeRate, SYSTEM_BASE_CURRENCY)
        ),
        projected_base_amount: moneyString(
          convertToBaseCurrency(projectedAmount, currency, exchangeRate, SYSTEM_BASE_CURRENCY)
        )
      })
    }

    const summary = rows.reduce(
      (totals, row) => ({
        accrued_amount: roundMoney(totals.accrued_amount + toFiniteNumber(row.accrued_base_amount)),
        projected_amount: roundMoney(totals.projected_amount + toFiniteNumber(row.projected_base_amount))
      }),
      { accrued_amount: 0, projected_amount: 0 }
    )

    return {
      success: true,
      data: {
        month,
        as_of_date: asOfDate,
        base_currency: SYSTEM_BASE_CURRENCY,
        summary: {
          accrued_amount: moneyString(summary.accrued_amount),
          projected_amount: moneyString(summary.projected_amount)
        },
        rows
      }
    }
  } catch {
    return { success: false, code: 'PAYROLL_FORECAST_FAILED', error: context.translations.messages.operationFailed }
  }
}

const applyPayrollLoanDeductions = async (transaction, salary, userId, executionTimestamp) => {
  if (salary.loan_status === 'DEDUCTED') {
    return {
      appliedDeduction: toFiniteNumber(salary.loan_deduction),
      appliedLoans: []
    }
  }

  const salaryRate = effectiveAfnExchangeRate(salary.currency, toFiniteNumber(salary.exchange_rate) || 1)

  const salaryCeiling = Math.max(
    0,
    subtractMoney(toFiniteNumber(salary.earned_salary), toFiniteNumber(salary.unpaid_leave_deduction))
  )

  const requestedDeduction = Math.min(toFiniteNumber(salary.loan_deduction), salaryCeiling)
  let remainingDeductionBase = convertToBaseCurrency(
    requestedDeduction,
    salary.currency,
    salaryRate,
    SYSTEM_BASE_CURRENCY
  )

  const salaryRange = getMonthRange(salary.timesheet_month)

  const loans =
    remainingDeductionBase > 0.005 ? await getActiveLoans(transaction, [salary.staff_id], salaryRange.end) : []

  const appliedLoans = []

  for (const loan of loans) {
    if (remainingDeductionBase <= 0.005) break

    const loanRate = effectiveAfnExchangeRate(loan.currency, loan.exchange_rate)
    const loanRemaining = toFiniteNumber(loan.remaining_balance)
    const scheduledInstallment = Math.min(toFiniteNumber(loan.monthly_deduction), loanRemaining)

    const installmentBase = convertToBaseCurrency(scheduledInstallment, loan.currency, loanRate, SYSTEM_BASE_CURRENCY)

    const appliedBase = Math.min(remainingDeductionBase, installmentBase)

    const appliedLoanCurrency = roundMoney(
      Math.min(scheduledInstallment, fromBaseCurrency(appliedBase, loan.currency, loanRate, SYSTEM_BASE_CURRENCY))
    )

    if (appliedLoanCurrency <= 0) continue

    const repayment = await applyLoanRepayment(transaction, {
      loanId: loan.id,
      amount: appliedLoanCurrency,
      source: 'SALARY_DEDUCTION',
      repaymentDate: executionTimestamp,
      referenceId: salary.id,
      createdByUserId: userId,
      notes: `Payroll deduction for ${salary.timesheet_month}`,
      baseCurrency: SYSTEM_BASE_CURRENCY,
      fxSnapshotRate: loan.exchange_rate,
      fxSnapshotAt: executionTimestamp
    })

    const actualAppliedBase = convertToBaseCurrency(
      repayment.appliedAmount,
      loan.currency,
      loanRate,
      SYSTEM_BASE_CURRENCY
    )

    remainingDeductionBase = Math.max(0, subtractMoney(remainingDeductionBase, actualAppliedBase))
    appliedLoans.push({
      loanId: loan.id,
      repaymentId: repayment.repayment.id,
      amount: repayment.appliedAmount.toFixed(2),
      principalAmount: repayment.principalAmount.toFixed(2),
      interestAmount: repayment.interestAmount.toFixed(2),
      currency: loan.currency
    })
  }

  const requestedDeductionBase = convertToBaseCurrency(
    requestedDeduction,
    salary.currency,
    salaryRate,
    SYSTEM_BASE_CURRENCY
  )

  const appliedDeductionBase = Math.max(0, subtractMoney(requestedDeductionBase, remainingDeductionBase))

  const appliedDeduction = roundMoney(
    Math.min(salaryCeiling, fromBaseCurrency(appliedDeductionBase, salary.currency, salaryRate, SYSTEM_BASE_CURRENCY))
  )

  return { appliedDeduction, appliedLoans }
}

const adjustmentPayload = payload => ({
  worked_days: String(payload?.worked_days ?? ''),
  off_days: String(payload?.off_days ?? ''),
  bonus_amount: String(payload?.bonus_amount ?? '0'),
  loan_deduction: String(payload?.loan_deduction ?? '0'),
  timesheet_summary: payload?.timesheet_summary,
  adjustment_reason: payload?.adjustment_reason ?? '',
  currency: payload?.currency ?? 'AFN',
  exchange_rate: String(payload?.exchange_rate ?? '65')
})

const salaryAuditSnapshot = salary => ({
  payrollSource: salary.payroll_source || 'CONTRACT',
  manualReason: salary.manual_reason || null,
  workedDays: moneyString(salary.worked_days, 1),
  offDays: moneyString(salary.off_days, 1),
  baseSalary: moneyString(salary.base_salary),
  dailyRate: moneyString(salary.base_daily_rate),
  earnedSalary: moneyString(salary.earned_salary),
  bonusAmount: moneyString(salary.bonus_amount),
  commissionAmount: moneyString(salary.commission_amount),
  loanDeduction: moneyString(salary.loan_deduction),
  unpaidLeaveDays: moneyString(salary.unpaid_leave_days, 1),
  unpaidLeaveDeduction: moneyString(salary.unpaid_leave_deduction),
  payableAmount: moneyString(salary.payable_amount),
  currency: salary.currency,
  exchangeRate: moneyString(salary.exchange_rate, 4),
  amountBase: moneyString(salary.amount_base)
})

const getPreparedAdjustment = async (salary, values, translations) => {
  const workedDays = toFiniteNumber(values.worked_days)
  const offDays = toFiniteNumber(values.off_days)
  const bonusAmount = toFiniteNumber(values.bonus_amount)
  const loanDeduction = toFiniteNumber(values.loan_deduction)
  const exchangeRate = toFiniteNumber(values.exchange_rate)

  if (workedDays + offDays > salary.total_month_days)
    return { success: false, error: translations.validation.daysExceedMonth }
  if (exchangeRate <= 0) return { success: false, error: translations.validation.rateInvalid }

  const setup = await getCompanySetupRecord()
  const baseCurrency = SYSTEM_BASE_CURRENCY
  const sourceCurrency = salary.currency || values.currency
  const sourceRate = toFiniteNumber(salary.exchange_rate) || exchangeRate

  const commissionAmount = roundMoney(
    convertCurrency(
      salary.commission_amount || 0,
      sourceCurrency,
      sourceRate,
      values.currency,
      exchangeRate,
      baseCurrency
    )
  )

  const baseSalary = convertCurrency(
    salary.base_salary,
    sourceCurrency,
    sourceRate,
    values.currency,
    exchangeRate,
    baseCurrency
  )

  const originalWorkedDays = toFiniteNumber(salary.worked_days)

  const calculation =
    workedDays === originalWorkedDays
      ? (() => {
          // Generated payroll can contain multiple contract rates. A bonus,
          // loan, FX, or off-day adjustment must retain its exact generated
          // earnings rather than recalculating them from a weighted average.
          const earnedSalary = roundMoney(
            convertCurrency(
              salary.earned_salary,
              sourceCurrency,
              sourceRate,
              values.currency,
              exchangeRate,
              baseCurrency
            )
          )

          const unpaidLeaveDeduction = roundMoney(
            convertCurrency(
              salary.unpaid_leave_deduction,
              sourceCurrency,
              sourceRate,
              values.currency,
              exchangeRate,
              baseCurrency
            )
          )

          const dailyRate = roundMoney(
            convertCurrency(
              salary.base_daily_rate,
              sourceCurrency,
              sourceRate,
              values.currency,
              exchangeRate,
              baseCurrency
            )
          )

          const availableForLoan = Math.max(0, subtractMoney(earnedSalary, unpaidLeaveDeduction))
          const appliedLoanDeduction = roundMoney(Math.min(Math.max(0, loanDeduction), availableForLoan))

          const payableAmount = Math.max(
            0,
            subtractMoney(
              roundMoney(earnedSalary + bonusAmount + commissionAmount),
              roundMoney(unpaidLeaveDeduction + appliedLoanDeduction)
            )
          )

          return {
            dailyRate,
            earnedSalary,
            unpaidLeaveDays: toFiniteNumber(salary.unpaid_leave_days),
            unpaidLeaveDeduction,
            loanDeduction: appliedLoanDeduction,
            payableAmount,
            amountBase: convertToBaseCurrency(payableAmount, values.currency, exchangeRate, SYSTEM_BASE_CURRENCY)
          }
        })()
      : calculateSalary({
          baseSalary,
          totalDays: salary.total_month_days,
          workedDays,
          unpaidLeaveDays: toFiniteNumber(salary.unpaid_leave_days),
          bonusAmount,
          commissionAmount,
          loanDeduction,
          currency: values.currency,
          exchangeRate,
          baseCurrency: SYSTEM_BASE_CURRENCY
        })

  return {
    success: true,
    data: {
      worked_days: new Prisma.Decimal(workedDays),
      off_days: new Prisma.Decimal(offDays),
      base_salary: new Prisma.Decimal(baseSalary),
      base_daily_rate: new Prisma.Decimal(calculation.dailyRate),
      earned_salary: new Prisma.Decimal(calculation.earnedSalary),
      bonus_amount: new Prisma.Decimal(bonusAmount),
      commission_amount: new Prisma.Decimal(commissionAmount),
      loan_deduction: new Prisma.Decimal(calculation.loanDeduction),
      unpaid_leave_days: new Prisma.Decimal(calculation.unpaidLeaveDays),
      unpaid_leave_deduction: new Prisma.Decimal(calculation.unpaidLeaveDeduction),
      payable_amount: new Prisma.Decimal(calculation.payableAmount),
      exchange_rate: new Prisma.Decimal(exchangeRate),
      amount_base: new Prisma.Decimal(calculation.amountBase),
      currency: values.currency,
      timesheet_summary:
        values.timesheet_summary === undefined ? salary.timesheet_summary : values.timesheet_summary || null,
      loan_status: calculation.loanDeduction > 0 ? 'PENDING' : 'NOT_APPLICABLE'
    }
  }
}

export const getFinanceSalaries = async (payload = {}) => {
  const context = await getContext(payload, READ_PERMISSIONS)

  if (!context.authorized) return { success: false, code: context.code, error: context.error }

  const month = typeof payload.month === 'string' ? payload.month : ''
  const monthValidation = safeParse(financeSalaryMonthSchema(context.translations.validation), { month })

  if (!monthValidation.success)
    return { success: false, code: 'VALIDATION_ERROR', error: monthValidation.issues[0]?.message }

  const page = Math.max(1, Number.parseInt(payload.page, 10) || 1)
  const limit = Math.min(MAX_PAGE_SIZE, Math.max(1, Number.parseInt(payload.limit, 10) || DEFAULT_PAGE_SIZE))
  const search = typeof payload.search === 'string' ? payload.search.trim() : ''
  const status = PAYROLL_STATUS_VALUES.includes(payload.status) ? payload.status : ''

  const where = {
    timesheet_month: month,
    ...(status && { status }),
    ...(search && {
      staff: {
        is: {
          OR: [
            { first_name: { contains: search } },
            { last_name: { contains: search } },
            { email: { contains: search } }
          ]
        }
      }
    })
  }

  try {
    const range = getMonthRange(month)
    const currentDate = getDateKeyInTimeZone('Asia/Kabul')

    const [setup, totalCount, salaries, summaryRows, periodRows, holidays, payableContracts] = await Promise.all([
      getCompanySetupRecord(),
      prisma.financesalary.count({ where }),
      prisma.financesalary.findMany({
        where,
        select: salarySelect,
        orderBy: { created_at: 'desc' },
        skip: (page - 1) * limit,
        take: limit
      }),
      prisma.financesalary.findMany({
        where,
        select: {
          staff_id: true,
          status: true,
          payroll_source: true,
          amount_base: true,
          loan_deduction: true,
          currency: true,
          exchange_rate: true
        }
      }),
      prisma.financesalary.findMany({
        where: { timesheet_month: month },
        select: { staff_id: true, status: true, payroll_source: true, needs_recalculation: true }
      }),
      prisma.companyholiday.findMany({
        where: { is_active: true, date: { lt: range.end }, end_date: { gte: range.start } },
        select: { date: true, end_date: true }
      }),
      prisma.hrmstaffcontract.findMany({
        where: {
          ...payrollPeriodContractWhere(range)
        },
        select: { staff_id: true },
        distinct: ['staff_id']
      })
    ])

    const baseCurrency = SYSTEM_BASE_CURRENCY
    const payableStaffIds = new Set(payableContracts.map(contract => contract.staff_id))

    const summary = summaryRows.reduce(
      (totals, row) => {
        const baseAmount = toFiniteNumber(row.amount_base)
        const loanBase = convertToBaseCurrency(row.loan_deduction, row.currency, row.exchange_rate, baseCurrency)

        if (row.status === 'REVERSED') return totals

        totals.total += baseAmount
        totals.loanDeductions += loanBase
        if (row.status === 'PAID') totals.paid += baseAmount
        else if (['DRAFT', 'FINALIZED'].includes(row.status)) totals.pending += baseAmount

        return totals
      },
      { total: 0, paid: 0, pending: 0, loanDeductions: 0 }
    )

    const activeSummaryRows = summaryRows.filter(row => row.status !== 'REVERSED')
    const paidSummaryRows = activeSummaryRows.filter(row => row.status === 'PAID')
    const pendingSummaryRows = activeSummaryRows.filter(row => ['DRAFT', 'FINALIZED'].includes(row.status))

    summary.totalUsd = sumBaseAtLockedRatesToUsd(activeSummaryRows)
    summary.paidUsd = sumBaseAtLockedRatesToUsd(paidSummaryRows)
    summary.pendingUsd = sumBaseAtLockedRatesToUsd(pendingSummaryRows)
    summary.loanDeductionsUsd = roundMoney(
      activeSummaryRows.reduce(
        (total, row) => total + convertToBaseCurrency(row.loan_deduction, row.currency, row.exchange_rate, 'USD'),
        0
      )
    )

    Object.keys(summary).forEach(key => {
      summary[key] = roundMoney(summary[key])
    })

    const canViewAmounts =
      hasPermission(context.session, 'finance:read') ||
      hasPermission(context.session, 'finance_salary_amounts:read') ||
      hasPermission(context.session, 'payroll_employee_amounts:read')

    const visibleSummary = canViewAmounts ? summary : Object.fromEntries(Object.keys(summary).map(key => [key, null]))

    return {
      success: true,
      data: {
        salaries: salaries.map(salary => ({
          ...redactSalaryForViewer(normalizeSalary(salary), context.session),
          contract_payable: salary.payroll_source === 'MANUAL' || payableStaffIds.has(salary.staff_id)
        })),
        totalCount,
        payoutCount: periodRows.length,
        payableCount: periodRows.filter(
          row => row.status === 'FINALIZED' && (row.payroll_source === 'MANUAL' || payableStaffIds.has(row.staff_id))
        ).length,
        blockedPaymentCount: periodRows.filter(
          row => row.status === 'FINALIZED' && row.payroll_source !== 'MANUAL' && !payableStaffIds.has(row.staff_id)
        ).length,
        hasGeneratedPayroll: periodRows.length > 0,
        hasAutomaticPayroll: periodRows.some(row => row.payroll_source !== 'MANUAL'),
        hasDraftPayroll: periodRows.some(row => row.status === PAYROLL_EDITABLE_STATUS),
        hasManualDraftPayroll: periodRows.some(
          row => row.status === PAYROLL_EDITABLE_STATUS && row.payroll_source === 'MANUAL'
        ),
        allManualPayroll: periodRows.length > 0 && periodRows.every(row => row.payroll_source === 'MANUAL'),
        needsRecalculation: periodRows.some(row => row.status === PAYROLL_EDITABLE_STATUS && row.needs_recalculation),
        allSalariesFinalized: periodRows.length > 0 && periodRows.every(row => row.status === 'FINALIZED'),
        isPayrollFinalized:
          periodRows.length > 0 && periodRows.every(row => PAYROLL_LOCKED_STATUSES.includes(row.status)),
        page,
        baseCurrency: SYSTEM_BASE_CURRENCY,
        summary: visibleSummary,
        payoutContext: {
          currentDate,
          isEarlyExecution: isEarlyPayrollExecution(month, currentDate),
          workingDaysToDate: getWorkingDaysThroughDate(
            month,
            currentDate,
            expandHolidayDateKeys(holidays, range.start, new Date(range.end.getTime() - 86_400_000))
          ),
          targetLedgerAccount: PAYROLL_LEDGER_ACCOUNT
        }
      }
    }
  } catch {
    return { success: false, code: 'SALARY_LOAD_FAILED', error: context.translations.messages.loadFailed }
  }
}

export const getFinanceSalaryOptions = async (payload = {}) => {
  const context = await getContext(payload, FORM_PERMISSIONS)

  if (!context.authorized) return { success: false, code: context.code, error: context.error }

  const monthValidation = safeParse(financeSalaryMonthSchema(context.translations.validation), {
    month: payload?.month ?? ''
  })

  try {
    const [staff, setup, paymentMethods, manualSalaries] = await Promise.all([
      prisma.hrmstaff.findMany({
        where: { status: 'ACTIVE' },
        select: staffSelect,
        orderBy: [{ first_name: 'asc' }, { last_name: 'asc' }],
        take: 500
      }),
      getCompanySetupRecord(),
      prisma.option.findMany({
        where: { category: 'PAYMENT_METHOD', is_active: true },
        select: { id: true, label: true, is_default: true },
        orderBy: [{ sort_order: 'asc' }, { label: 'asc' }]
      }),
      monthValidation.success
        ? prisma.financesalary.findMany({
            where: { timesheet_month: monthValidation.output.month, payroll_source: 'MANUAL' },
            select: { staff_id: true }
          })
        : Promise.resolve([])
    ])

    return {
      success: true,
      data: {
        staff: staff.map(withStaffName),
        manualStaffIds: manualSalaries.map(salary => salary.staff_id),
        paymentMethods,
        baseCurrency: SYSTEM_BASE_CURRENCY,
        exchangeRate: setup.usd_afn_exchange_rate || '65.0000',
        company: setup
      }
    }
  } catch {
    return {
      success: false,
      code: 'SALARY_OPTIONS_LOAD_FAILED',
      error: context.translations.messages.optionsLoadFailed
    }
  }
}

export const getFinanceSalaryDetail = async (id, payload = {}) => {
  const context = await getContext(payload, READ_PERMISSIONS)

  if (!context.authorized) return { success: false, code: context.code, error: context.error }

  try {
    const salaryId = normalizeId(id)

    const [salary, setup, branding, paymentAudit] = await Promise.all([
      prisma.financesalary.findUnique({ where: { id: salaryId }, select: salarySelect }),
      getCompanySetupRecord(),
      getBrandingSettings(),
      prisma.auditlog.findFirst({
        where: {
          action: 'FINANCE_SALARY_PAID',
          module: 'FINANCE',
          details: { path: '$.salaryId', equals: salaryId }
        },
        select: { details: true, user: { select: { id: true, name: true, email: true } } },
        orderBy: { created_at: 'desc' }
      })
    ])

    if (!salary) return { success: false, code: 'NOT_FOUND', error: context.translations.messages.notFound }

    const auditedProcessor = paymentAudit?.user
      ? {
          id: paymentAudit.user.id,
          full_name: paymentAudit.user.name || paymentAudit.user.email,
          email: paymentAudit.user.email,
          source: 'USER'
        }
      : paymentAudit?.details?.executedByUserId
        ? {
            id: paymentAudit.details.executedByUserId,
            full_name: paymentAudit.details.executedByName || paymentAudit.details.executedByEmail,
            email: paymentAudit.details.executedByEmail || null,
            source: 'USER'
          }
        : null

    return {
      success: true,
      data: {
        salary: {
          ...redactSalaryForViewer(normalizeSalary(salary), context.session),
          processor_identity: salary.processed_by ? null : auditedProcessor
        },
        company: { ...setup, company_logo: setup.company_logo || branding.lightLogoUrl || null }
      }
    }
  } catch {
    return { success: false, code: 'SALARY_DETAIL_LOAD_FAILED', error: context.translations.messages.detailLoadFailed }
  }
}

export const generateMonthlyPayroll = async (month, payload = {}) => {
  const context = await getContext(payload, GENERATE_PERMISSIONS)

  if (!context.authorized) return { success: false, code: context.code, error: context.error }

  const validation = safeParse(financeSalaryMonthSchema(context.translations.validation), { month })

  if (!validation.success) return { success: false, code: 'VALIDATION_ERROR', error: validation.issues[0]?.message }
  if (isActiveOrFuturePayrollMonth(validation.output.month)) return activePayrollPeriodError(context.translations)

  const range = getMonthRange(validation.output.month)

  try {
    const [
      staffMembers,
      existing,
      timesheets,
      approvedLeaves,
      holidays,
      setup,
      contractSnapshots,
      approvedCommissions
    ] = await Promise.all([
      prisma.hrmstaff.findMany({
        where: {
          ...payrollPeriodStaffWhere(range)
        },
        select: staffSelect,
        orderBy: [{ first_name: 'asc' }, { last_name: 'asc' }]
      }),
      prisma.financesalary.findMany({
        where: { timesheet_month: validation.output.month },
        select: { staff_id: true, payroll_source: true }
      }),
      prisma.hrmstafftimesheet.findMany({
        where: { date: { gte: range.start, lt: range.end } },
        select: { staff_id: true, date: true, status: true, hours_worked: true }
      }),
      prisma.hrmstaffleave.findMany({
        where: {
          start_date: { lt: range.end },
          end_date: { gte: range.start },
          status: { is: { category: 'LEAVE_STATUS', value: 'APPROVED' } }
        },
        select: {
          staff_id: true,
          start_date: true,
          end_date: true,
          total_days: true,
          duration_type: true,
          leave_type: { select: { leave_behavior: true } }
        }
      }),
      prisma.companyholiday.findMany({
        where: { is_active: true, date: { lt: range.end }, end_date: { gte: range.start } },
        select: { date: true, end_date: true, type: true }
      }),
      getCompanySetupRecord(),
      prisma.hrmstaffcontract.findMany({
        where: payrollPeriodContractWhere(range),
        select: {
          id: true,
          staff_id: true,
          contract_number: true,
          start_date: true,
          end_date: true,
          termination_date: true,
          base_salary: true,
          salary_currency: true,
          salary_exchange_rate: true
        },
        orderBy: [{ start_date: 'desc' }, { created_at: 'desc' }]
      }),
      prisma.projectcommission.findMany({
        where: { payroll_month: validation.output.month, status: 'APPROVED', finance_salary_id: null },
        select: { id: true, staff_id: true, amount: true, amount_base: true, currency: true }
      })
    ])

    if (existing.some(item => item.payroll_source !== 'MANUAL'))
      return {
        success: false,
        code: 'PAYROLL_ALREADY_GENERATED',
        error: context.translations.messages.payrollAlreadyGenerated
      }

    if (staffMembers.length === 0)
      return { success: false, code: 'NO_ELIGIBLE_STAFF', error: context.translations.messages.noEligibleStaff }

    const existingStaff = new Set(existing.map(item => item.staff_id))
    const eligible = staffMembers.filter(staff => !existingStaff.has(staff.id))

    const loans = eligible.length
      ? await getActiveLoans(
          prisma,
          eligible.map(staff => staff.id),
          range.end
        )
      : []

    const workingDates = range.workingDates

    if (workingDates.length === 0) {
      return { success: false, code: 'EMPTY_WORKING_CALENDAR', error: context.translations.messages.operationFailed }
    }

    const workingDateKeys = new Set(workingDates.map(dateKey))

    const holidayDateKeys = new Set(
      expandHolidayDateKeys(
        holidays.filter(item => item.type !== 'UNPAID'),
        range.start,
        new Date(range.end.getTime() - 86_400_000)
      ).filter(key => workingDateKeys.has(key))
    )

    const attendance = new Map()

    timesheets.forEach(row => {
      const current = attendance.get(row.staff_id) || {
        presentDates: new Set(),
        hours: 0
      }

      const normalizedStatus = row.status?.toUpperCase()

      if (WORK_ATTENDANCE_STATUS_VALUES.includes(normalizedStatus)) current.presentDates.add(dateKey(row.date))
      current.hours += toFiniteNumber(row.hours_worked)
      attendance.set(row.staff_id, current)
    })

    const paidLeavesByStaff = new Map()
    const unpaidLeavesByStaff = new Map()

    approvedLeaves.forEach(leave => {
      const collection = leave.leave_type.leave_behavior === 'UNPAID' ? unpaidLeavesByStaff : paidLeavesByStaff

      collection.set(leave.staff_id, [...(collection.get(leave.staff_id) || []), leave])
    })

    const loansByStaff = new Map()

    loans.forEach(loan => loansByStaff.set(loan.staff_id, [...(loansByStaff.get(loan.staff_id) || []), loan]))

    const generationTimestamp = new Date()

    const created = await prisma.$transaction(async transaction => {
      let count = 0

      for (const staff of eligible) {
        const staffAttendance = attendance.get(staff.id) || {
          presentDates: new Set(),
          hours: 0
        }

        const coverage = buildContractCoverage({
          staff,
          contracts: contractSnapshots.filter(contract => contract.staff_id === staff.id),
          workingDates
        })

        // A staff member may have a contract which intersects a month but no
        // payable working date in it. Do not create a zero-value payroll row.
        if (!coverage.length) continue

        const latestCoverage = coverage[coverage.length - 1]
        const currency = payrollCurrencyFor(latestCoverage.contract)

        const exchangeRate =
          currency === 'USD'
            ? toFiniteNumber(latestCoverage.contract.salary_exchange_rate) ||
              toFiniteNumber(setup.usd_afn_exchange_rate) ||
              65
            : 1

        const staffCommissions = approvedCommissions.filter(commission => commission.staff_id === staff.id)

        const commissionAmount = roundMoney(
          staffCommissions.reduce((total, commission) => {
            if (commission.currency === currency) return total + toFiniteNumber(commission.amount)
            if (currency === SYSTEM_BASE_CURRENCY) return total + toFiniteNumber(commission.amount_base)

            return total + toFiniteNumber(commission.amount_base) / exchangeRate
          }, 0)
        )

        const coveredDateKeys = new Set(coverage.map(item => item.key))
        const coverageByDate = new Map(coverage.map(item => [item.key, item]))
        const contractSegments = new Map()

        for (const item of coverage) {
          const contractCurrency = payrollCurrencyFor(item.contract)

          const contractExchangeRate =
            contractCurrency === 'USD'
              ? toFiniteNumber(item.contract.salary_exchange_rate) || toFiniteNumber(setup.usd_afn_exchange_rate) || 65
              : 1

          const nativeDailyRate = toFiniteNumber(item.contract.base_salary) / workingDates.length

          const payrollDailyRate = convertCurrency(
            nativeDailyRate,
            contractCurrency,
            contractExchangeRate,
            currency,
            exchangeRate,
            SYSTEM_BASE_CURRENCY
          )

          const segment = contractSegments.get(item.contract.id) || {
            contractId: item.contract.id,
            contractNumber: item.contract.contract_number,
            startDate: dateKey(item.contract.start_date),
            endDate: contractEndKey(item.contract),
            days: 0,
            nativeSalary: toFiniteNumber(item.contract.base_salary),
            nativeCurrency: contractCurrency,
            nativeExchangeRate: contractExchangeRate,
            nativeDailyRate,
            payrollDailyRate
          }

          segment.days += 1
          contractSegments.set(item.contract.id, segment)
          coverageByDate.set(item.key, { ...item, payrollDailyRate })
        }

        const recordedPresentDates = new Set(
          [...staffAttendance.presentDates].filter(key => workingDateKeys.has(key) && coveredDateKeys.has(key))
        )

        const paidHolidayDates = new Set([...holidayDateKeys].filter(key => coveredDateKeys.has(key)))

        const presentPayableDates = new Set([...recordedPresentDates, ...paidHolidayDates])

        const paidLeavePortions = addLeavePortions({
          leaves: paidLeavesByStaff.get(staff.id) || [],
          range,
          coveredDateKeys,
          excludedDateKeys: presentPayableDates
        })

        const unpaidLeavePortions = addLeavePortions({
          leaves: unpaidLeavesByStaff.get(staff.id) || [],
          range,
          coveredDateKeys,
          excludedDateKeys: presentPayableDates
        })

        const amountForPortions = portions =>
          roundMoney(
            [...portions.entries()].reduce(
              (total, [key, portion]) => total + toFiniteNumber(coverageByDate.get(key)?.payrollDailyRate) * portion,
              0
            )
          )

        const amountForFullDates = dates =>
          roundMoney(
            [...dates].reduce((total, key) => total + toFiniteNumber(coverageByDate.get(key)?.payrollDailyRate), 0)
          )

        const paidLeaveDays = roundHalfDay([...paidLeavePortions.values()].reduce((total, value) => total + value, 0))

        const unpaidLeaveDays = roundHalfDay(
          [...unpaidLeavePortions.values()].reduce((total, value) => total + value, 0)
        )

        const payableDays = roundHalfDay(presentPayableDates.size + paidLeaveDays)
        const absentDays = Math.max(0, roundHalfDay(coverage.length - payableDays))
        const coverageSalary = amountForFullDates(coveredDateKeys)
        const averageDailyRate = coverage.length ? coverageSalary / coverage.length : 0

        const payableEarnings = roundMoney(
          amountForFullDates(presentPayableDates) + amountForPortions(paidLeavePortions)
        )

        const unpaidLeaveDeduction = amountForPortions(unpaidLeavePortions)

        // Keep the gross earning and unpaid-leave deduction separate on the
        // payslip while preserving the exact net pay for every contract day.
        const earnedSalary = roundMoney(payableEarnings + unpaidLeaveDeduction)

        const scheduledLoanDeduction = (loansByStaff.get(staff.id) || []).reduce((total, loan) => {
          const loanAmount = Math.min(toFiniteNumber(loan.monthly_deduction), toFiniteNumber(loan.remaining_balance))

          return (
            total +
            convertCurrency(loanAmount, loan.currency, loan.exchange_rate, currency, exchangeRate, SYSTEM_BASE_CURRENCY)
          )
        }, 0)

        const loanDeduction = roundMoney(Math.min(scheduledLoanDeduction, Math.max(0, payableEarnings)))

        const payableAmount = Math.max(
          0,
          roundMoney(earnedSalary + commissionAmount - unpaidLeaveDeduction - loanDeduction)
        )

        const amountBase = convertToBaseCurrency(payableAmount, currency, exchangeRate, SYSTEM_BASE_CURRENCY)

        const timesheetSummary = JSON.stringify({
          workingDays: coverage.length,
          payableDays,
          absentDays,
          paidLeaveDays,
          unpaidLeaveDays,
          loggedHours: Number(staffAttendance.hours.toFixed(2)),
          contractSegments: [...contractSegments.values()].map(segment => ({
            ...segment,
            payrollDailyRate: roundMoney(segment.payrollDailyRate),
            nativeDailyRate: roundMoney(segment.nativeDailyRate)
          }))
        })

        const salary = await transaction.financesalary.create({
          data: {
            staff_id: staff.id,
            timesheet_month: validation.output.month,
            total_month_days: coverage.length,
            worked_days: new Prisma.Decimal(payableDays),
            off_days: new Prisma.Decimal(absentDays),
            base_salary: new Prisma.Decimal(coverageSalary),
            base_daily_rate: new Prisma.Decimal(averageDailyRate),
            earned_salary: new Prisma.Decimal(earnedSalary),
            bonus_amount: new Prisma.Decimal(0),
            commission_amount: new Prisma.Decimal(commissionAmount),
            loan_deduction: new Prisma.Decimal(loanDeduction),
            unpaid_leave_days: new Prisma.Decimal(unpaidLeaveDays),
            unpaid_leave_deduction: new Prisma.Decimal(unpaidLeaveDeduction),
            payable_amount: new Prisma.Decimal(payableAmount),
            exchange_rate: new Prisma.Decimal(exchangeRate),
            fx_snapshot_at: generationTimestamp,
            loan_status: loanDeduction > 0 ? 'PENDING' : 'NOT_APPLICABLE',
            amount_base: new Prisma.Decimal(amountBase),
            currency,
            payroll_source: 'CONTRACT',
            status: 'DRAFT',
            timesheet_summary: timesheetSummary
          },
          select: { id: true }
        })

        if (staffCommissions.length) {
          await transaction.projectcommission.updateMany({
            where: { id: { in: staffCommissions.map(commission => commission.id) }, status: 'APPROVED' },
            data: { status: 'INCLUDED', finance_salary_id: salary.id }
          })
        }

        count += 1
      }

      await transaction.auditlog.create({
        data: {
          user_id: context.session.user.id,
          action: 'FINANCE_SALARY_BATCH_GENERATED',
          module: 'FINANCE',
          details: { timesheetMonth: validation.output.month, generated: count, skipped: existing.length }
        }
      })

      return count
    })

    revalidateSalaryPages()

    return {
      success: true,
      data: { created, skipped: existing.length },
      message: context.translations.messages.generated
        .replace('{created}', String(created))
        .replace('{skipped}', String(existing.length))
    }
  } catch (error) {
    if (error?.code === 'P2002')
      return { success: false, code: 'DUPLICATE_PAYROLL', error: context.translations.messages.duplicate }

    return { success: false, code: 'SALARY_GENERATION_FAILED', error: context.translations.messages.operationFailed }
  }
}

export const createManualSalary = async (payload = {}) => {
  const context = await getContext(payload, CREATE_PERMISSIONS)

  if (!context.authorized) return { success: false, code: context.code, error: context.error }

  const validation = safeParse(createManualSalarySchema(context.translations.validation), {
    staff_id: payload?.staff_id ?? '',
    timesheet_month: payload?.timesheet_month ?? '',
    amount: String(payload?.amount ?? ''),
    manual_reason: payload?.manual_reason ?? '',
    currency: payload?.currency ?? 'AFN',
    exchange_rate: String(payload?.exchange_rate ?? '65')
  })

  if (!validation.success) return { success: false, code: 'VALIDATION_ERROR', error: validation.issues[0]?.message }

  if (validation.output.timesheet_month > currentPayrollMonth()) {
    return activePayrollPeriodError(context.translations)
  }

  if (toFiniteNumber(validation.output.amount) <= 0) {
    return { success: false, code: 'VALIDATION_ERROR', error: context.translations.validation.numberInvalid }
  }

  try {
    const range = getMonthRange(validation.output.timesheet_month)

    const [staff, coveredContract] = await Promise.all([
      prisma.hrmstaff.findFirst({
        where: {
          id: validation.output.staff_id,
          join_date: { lt: range.end },
          OR: [{ status: 'ACTIVE' }, { termination_date: { gte: range.start } }]
        },
        select: staffSelect
      }),
      prisma.hrmstaffcontract.findFirst({
        where: { staff_id: validation.output.staff_id, ...payrollPeriodContractWhere(range) },
        select: { id: true }
      })
    ])

    if (!staff) return { success: false, code: 'INVALID_STAFF', error: context.translations.validation.invalidStaff }

    if (coveredContract) {
      return {
        success: false,
        code: 'CONTRACT_COVERAGE_EXISTS',
        error: context.translations.messages.manualContractCovered
      }
    }

    const totalDays = range.workingDays

    if (totalDays === 0) {
      return { success: false, code: 'EMPTY_WORKING_CALENDAR', error: context.translations.messages.operationFailed }
    }

    const amount = roundMoney(toFiniteNumber(validation.output.amount))

    // Persist the day's USD/AFN quote even for an AFN salary.  It has no
    // effect on the AFN base amount, but it is needed for an accurate
    // historical USD view later.
    const exchangeRate = toFiniteNumber(validation.output.exchange_rate)

    if (exchangeRate <= 0)
      return { success: false, code: 'VALIDATION_ERROR', error: context.translations.validation.rateInvalid }

    const dailyRate = roundMoney(amount / totalDays)
    const amountBase = convertToBaseCurrency(amount, validation.output.currency, exchangeRate, SYSTEM_BASE_CURRENCY)

    const timesheetSummary = JSON.stringify({
      manual: true,
      workingDays: totalDays,
      payableDays: totalDays,
      absentDays: 0,
      paidLeaveDays: 0,
      unpaidLeaveDays: 0,
      loggedHours: 0
    })

    const created = await prisma.$transaction(async transaction => {
      const salary = await transaction.financesalary.create({
        data: {
          staff_id: staff.id,
          timesheet_month: validation.output.timesheet_month,
          total_month_days: totalDays,
          worked_days: new Prisma.Decimal(totalDays),
          off_days: new Prisma.Decimal(0),
          base_salary: new Prisma.Decimal(amount),
          base_daily_rate: new Prisma.Decimal(dailyRate),
          earned_salary: new Prisma.Decimal(amount),
          bonus_amount: new Prisma.Decimal(0),
          commission_amount: new Prisma.Decimal(0),
          loan_deduction: new Prisma.Decimal(0),
          unpaid_leave_days: new Prisma.Decimal(0),
          unpaid_leave_deduction: new Prisma.Decimal(0),
          payable_amount: new Prisma.Decimal(amount),
          exchange_rate: new Prisma.Decimal(exchangeRate),
          amount_base: new Prisma.Decimal(amountBase),
          currency: validation.output.currency,
          payroll_source: 'MANUAL',
          manual_reason: validation.output.manual_reason,
          loan_status: 'NOT_APPLICABLE',
          status: 'DRAFT',
          timesheet_summary: timesheetSummary
        },
        select: salarySelect
      })

      await transaction.auditlog.create({
        data: {
          user_id: context.session.user.id,
          action: 'FINANCE_MANUAL_SALARY_CREATED',
          module: 'FINANCE',
          details: {
            salaryId: salary.id,
            staffId: staff.id,
            timesheetMonth: salary.timesheet_month,
            amount: amount.toFixed(2),
            currency: validation.output.currency,
            reason: validation.output.manual_reason
          }
        }
      })

      return salary
    })

    revalidateSalaryPages()

    return { success: true, data: normalizeSalary(created), message: context.translations.messages.manualCreated }
  } catch (error) {
    if (error?.code === 'P2002')
      return { success: false, code: 'DUPLICATE_PAYROLL', error: context.translations.messages.duplicate }

    return { success: false, code: 'MANUAL_SALARY_CREATE_FAILED', error: context.translations.messages.operationFailed }
  }
}

export const updateManualSalary = async (id, payload = {}) => {
  const context = await getContext(payload, UPDATE_PERMISSIONS)

  if (!context.authorized) return { success: false, code: context.code, error: context.error }

  const salaryId = normalizeId(id)

  if (!salaryId) return { success: false, code: 'NOT_FOUND', error: context.translations.messages.notFound }

  try {
    const current = await prisma.financesalary.findUnique({ where: { id: salaryId }, select: salarySelect })

    if (!current) return { success: false, code: 'NOT_FOUND', error: context.translations.messages.notFound }
    if (current.status !== PAYROLL_EDITABLE_STATUS)
      return { success: false, code: 'PAYROLL_LOCKED', error: context.translations.messages.finalizedLocked }

    if (current.payroll_source !== 'MANUAL') {
      return { success: false, code: 'NOT_MANUAL_SALARY', error: context.translations.messages.operationFailed }
    }

    const validation = safeParse(createManualSalarySchema(context.translations.validation), {
      staff_id: current.staff_id,
      timesheet_month: current.timesheet_month,
      amount: String(payload?.amount ?? ''),
      manual_reason: payload?.manual_reason ?? '',
      currency: payload?.currency ?? 'AFN',
      exchange_rate: String(payload?.exchange_rate ?? '65')
    })

    if (!validation.success) return { success: false, code: 'VALIDATION_ERROR', error: validation.issues[0]?.message }

    const amount = roundMoney(toFiniteNumber(validation.output.amount))

    if (amount <= 0) {
      return { success: false, code: 'VALIDATION_ERROR', error: context.translations.validation.numberInvalid }
    }

    const range = getMonthRange(current.timesheet_month)
    const totalDays = range.workingDays

    if (totalDays === 0) {
      return { success: false, code: 'EMPTY_WORKING_CALENDAR', error: context.translations.messages.operationFailed }
    }

    const exchangeRate = toFiniteNumber(validation.output.exchange_rate)

    if (exchangeRate <= 0) {
      return { success: false, code: 'VALIDATION_ERROR', error: context.translations.validation.rateInvalid }
    }

    const dailyRate = roundMoney(amount / totalDays)
    const amountBase = convertToBaseCurrency(amount, validation.output.currency, exchangeRate, SYSTEM_BASE_CURRENCY)

    const timesheetSummary = JSON.stringify({
      manual: true,
      workingDays: totalDays,
      payableDays: totalDays,
      absentDays: 0,
      paidLeaveDays: 0,
      unpaidLeaveDays: 0,
      loggedHours: 0
    })

    const updated = await prisma.$transaction(
      async transaction => {
        const updateResult = await transaction.financesalary.updateMany({
          where: { id: current.id, status: PAYROLL_EDITABLE_STATUS, payroll_source: 'MANUAL' },
          data: {
            total_month_days: totalDays,
            worked_days: new Prisma.Decimal(totalDays),
            off_days: new Prisma.Decimal(0),
            base_salary: new Prisma.Decimal(amount),
            base_daily_rate: new Prisma.Decimal(dailyRate),
            earned_salary: new Prisma.Decimal(amount),
            bonus_amount: new Prisma.Decimal(0),
            commission_amount: new Prisma.Decimal(0),
            loan_deduction: new Prisma.Decimal(0),
            unpaid_leave_days: new Prisma.Decimal(0),
            unpaid_leave_deduction: new Prisma.Decimal(0),
            payable_amount: new Prisma.Decimal(amount),
            exchange_rate: new Prisma.Decimal(exchangeRate),
            amount_base: new Prisma.Decimal(amountBase),
            currency: validation.output.currency,
            manual_reason: validation.output.manual_reason,
            loan_status: 'NOT_APPLICABLE',
            timesheet_summary: timesheetSummary
          }
        })

        if (updateResult.count !== 1) return null

        const salary = await transaction.financesalary.findUnique({ where: { id: current.id }, select: salarySelect })

        await transaction.auditlog.create({
          data: {
            user_id: context.session.user.id,
            action: 'FINANCE_MANUAL_SALARY_UPDATED',
            module: 'FINANCE',
            details: {
              salaryId: salary.id,
              staffId: salary.staff_id,
              timesheetMonth: salary.timesheet_month,
              previousValues: salaryAuditSnapshot(current),
              newValues: salaryAuditSnapshot(salary)
            }
          }
        })

        return salary
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable }
    )

    if (!updated) {
      return { success: false, code: 'PAYROLL_LOCKED', error: context.translations.messages.finalizedLocked }
    }

    revalidateSalaryPages()

    return { success: true, data: normalizeSalary(updated), message: context.translations.messages.manualUpdated }
  } catch {
    return { success: false, code: 'MANUAL_SALARY_UPDATE_FAILED', error: context.translations.messages.operationFailed }
  }
}

export const updateFinanceSalary = async (id, payload = {}) => {
  const context = await getContext(payload, UPDATE_PERMISSIONS)

  if (!context.authorized) return { success: false, code: context.code, error: context.error }

  const validation = safeParse(
    financeSalaryAdjustmentSchema(context.translations.validation),
    adjustmentPayload(payload)
  )

  if (!validation.success) return { success: false, code: 'VALIDATION_ERROR', error: validation.issues[0]?.message }

  try {
    const current = await prisma.financesalary.findUnique({
      where: { id: normalizeId(id) },
      select: {
        id: true,
        status: true,
        staff_id: true,
        timesheet_month: true,
        total_month_days: true,
        worked_days: true,
        off_days: true,
        base_salary: true,
        base_daily_rate: true,
        earned_salary: true,
        bonus_amount: true,
        commission_amount: true,
        loan_deduction: true,
        unpaid_leave_days: true,
        unpaid_leave_deduction: true,
        payable_amount: true,
        currency: true,
        exchange_rate: true,
        amount_base: true,
        timesheet_summary: true,
        payroll_source: true,
        manual_reason: true
      }
    })

    if (!current) return { success: false, code: 'NOT_FOUND', error: context.translations.messages.notFound }
    if (current.status !== PAYROLL_EDITABLE_STATUS)
      return { success: false, code: 'PAYROLL_LOCKED', error: context.translations.messages.finalizedLocked }
    if (current.payroll_source === 'MANUAL')
      return {
        success: false,
        code: 'MANUAL_SALARY_RECREATE_REQUIRED',
        error: context.translations.messages.manualRecreateRequired
      }

    const prepared = await getPreparedAdjustment(current, validation.output, context.translations)

    if (!prepared.success) return { success: false, code: 'VALIDATION_ERROR', error: prepared.error }

    const updated = await prisma.$transaction(
      async transaction => {
        const updateResult = await transaction.financesalary.updateMany({
          where: { id: current.id, status: PAYROLL_EDITABLE_STATUS },
          data: prepared.data
        })

        if (updateResult.count !== 1) return null

        const salary = await transaction.financesalary.findUnique({
          where: { id: current.id },
          select: salarySelect
        })

        await transaction.auditlog.create({
          data: {
            user_id: context.session.user.id,
            action: 'FINANCE_SALARY_UPDATED',
            module: 'FINANCE',
            details: {
              salaryId: salary.id,
              staffId: salary.staff_id,
              timesheetMonth: salary.timesheet_month,
              adjustmentReason: validation.output.adjustment_reason,
              previousValues: salaryAuditSnapshot(current),
              newValues: salaryAuditSnapshot(salary)
            }
          }
        })

        return salary
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable }
    )

    if (!updated) {
      return { success: false, code: 'PAYROLL_LOCKED', error: context.translations.messages.finalizedLocked }
    }

    revalidateSalaryPages()

    return { success: true, data: normalizeSalary(updated), message: context.translations.messages.updated }
  } catch {
    return { success: false, code: 'SALARY_UPDATE_FAILED', error: context.translations.messages.operationFailed }
  }
}

export const finalizeMonthlyPayroll = async (month, payload = {}) => {
  const context = await getContext(payload, FINALIZE_PERMISSIONS)

  if (!context.authorized) return { success: false, code: context.code, error: context.error }

  const validation = safeParse(financeSalaryMonthSchema(context.translations.validation), { month })

  if (!validation.success) return { success: false, code: 'VALIDATION_ERROR', error: validation.issues[0]?.message }
  if (validation.output.month > currentPayrollMonth()) return activePayrollPeriodError(context.translations)

  const isCurrentManualSettlementPeriod = validation.output.month === currentPayrollMonth()

  try {
    const result = await prisma.$transaction(
      async transaction => {
        const payroll = await transaction.financesalary.findMany({
          where: { timesheet_month: validation.output.month },
          select: salarySelect
        })

        if (payroll.length === 0) return { error: 'NOT_FOUND' }

        if (isCurrentManualSettlementPeriod && payroll.some(item => item.payroll_source !== 'MANUAL')) {
          return { error: 'ACTIVE_PAYROLL_PERIOD' }
        }

        if (payroll.some(item => item.status === PAYROLL_EDITABLE_STATUS && item.needs_recalculation)) {
          return { error: 'RECALCULATION_REQUIRED' }
        }

        if (payroll.some(item => ![PAYROLL_EDITABLE_STATUS, ...PAYROLL_LOCKED_STATUSES].includes(item.status))) {
          return { error: 'INVALID_STATUS' }
        }

        const drafts = payroll.filter(item => item.status === PAYROLL_EDITABLE_STATUS)
        const draftIds = drafts.map(item => item.id)

        if (draftIds.length === 0) return { error: 'ALREADY_FINALIZED' }

        for (const salary of drafts) {
          await transaction.financesalary.update({
            where: { id: salary.id },
            data: {
              status: 'FINALIZED',
              loan_status: toFiniteNumber(salary.loan_deduction) > 0.005 ? 'PENDING' : 'NOT_APPLICABLE',
              ...(salary.payroll_source === 'MANUAL' && { approved_by_user_id: context.session.user.id })
            }
          })
        }

        await transaction.auditlog.create({
          data: {
            user_id: context.session.user.id,
            action: 'FINANCE_PAYROLL_FINALIZED',
            module: 'FINANCE',
            details: {
              timesheetMonth: validation.output.month,
              salaryIds: draftIds,
              count: draftIds.length,
              loanDeductionsPosted: false
            }
          }
        })

        return { count: draftIds.length, manualOnly: drafts.every(salary => salary.payroll_source === 'MANUAL') }
      },
      {
        isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
        maxWait: 10_000,
        timeout: 60_000
      }
    )

    if (result.error === 'NOT_FOUND') {
      return { success: false, code: 'NOT_FOUND', error: context.translations.messages.payrollNotFound }
    }

    if (result.error === 'ALREADY_FINALIZED') {
      return { success: false, code: 'ALREADY_FINALIZED', error: context.translations.messages.alreadyFinalized }
    }

    if (result.error === 'INVALID_STATUS') {
      return { success: false, code: 'INVALID_PAYROLL_STATUS', error: context.translations.messages.operationFailed }
    }

    if (result.error === 'RECALCULATION_REQUIRED') {
      return {
        success: false,
        code: 'PAYROLL_RECALCULATION_REQUIRED',
        error: context.translations.messages.recalculationRequired
      }
    }

    revalidateSalaryPages()

    return {
      success: true,
      data: { count: result.count, month: validation.output.month },
      message: result.manualOnly
        ? context.translations.messages.manualFinalized
        : context.translations.messages.finalized
    }
  } catch {
    return { success: false, code: 'PAYROLL_FINALIZATION_FAILED', error: context.translations.messages.operationFailed }
  }
}

export const rollbackFinalizedSalary = async (salaryId, payload = {}) => {
  const context = await getContext(payload, FINALIZE_PERMISSIONS)

  if (!context.authorized) return { success: false, code: context.code, error: context.error }

  const id = normalizeId(salaryId)

  if (!id) return { success: false, code: 'NOT_FOUND', error: context.translations.messages.notFound }

  try {
    const rolledBack = await prisma.$transaction(
      async transaction => {
        const salary = await transaction.financesalary.findUnique({
          where: { id },
          select: {
            id: true,
            status: true,
            staff_id: true,
            timesheet_month: true,
            payroll_source: true
          }
        })

        if (!salary) return { error: 'NOT_FOUND' }
        if (salary.status !== 'FINALIZED') return { error: 'NOT_FINALIZED' }

        const updateResult = await transaction.financesalary.updateMany({
          where: { id: salary.id, status: 'FINALIZED' },
          data: {
            status: PAYROLL_EDITABLE_STATUS,
            ...(salary.payroll_source === 'MANUAL' && { approved_by_user_id: null })
          }
        })

        if (updateResult.count !== 1) return { error: 'NOT_FINALIZED' }

        await transaction.auditlog.create({
          data: {
            user_id: context.session.user.id,
            action: 'FINANCE_SALARY_ROLLED_BACK_TO_DRAFT',
            module: 'FINANCE',
            details: {
              salaryId: salary.id,
              staffId: salary.staff_id,
              timesheetMonth: salary.timesheet_month,
              previousStatus: salary.status,
              clearedManualApproval: salary.payroll_source === 'MANUAL'
            }
          }
        })

        return { salaryId: salary.id }
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable }
    )

    if (rolledBack.error === 'NOT_FOUND') {
      return { success: false, code: 'NOT_FOUND', error: context.translations.messages.notFound }
    }

    if (rolledBack.error === 'NOT_FINALIZED') {
      return { success: false, code: 'PAYROLL_NOT_ROLLBACK_ELIGIBLE', error: context.translations.messages.rollbackUnavailable }
    }

    revalidateSalaryPages()

    return { success: true, data: rolledBack, message: context.translations.messages.rolledBack }
  } catch {
    return { success: false, code: 'PAYROLL_ROLLBACK_FAILED', error: context.translations.messages.operationFailed }
  }
}

const ensurePayrollExpenseType = transaction =>
  transaction.option.upsert({
    where: { category_value: { category: 'EXPENSE_TYPE', value: 'PAYROLL_EXPENSES' } },
    update: { label: 'Payroll Expenses', is_active: true },
    create: {
      category: 'EXPENSE_TYPE',
      label: 'Payroll Expenses',
      value: 'PAYROLL_EXPENSES',
      color_code: 'info',
      sort_order: 9,
      is_active: true
    },
    select: { id: true }
  })

const settleSalaryPayment = async (
  transaction,
  {
    salary,
    processor,
    context,
    executionTimestamp,
    currentDate,
    expenseTypeId,
    paymentMethodId,
    paymentMethod,
    contractVerified = false
  }
) => {
  const earlyExecution = isEarlyPayrollExecution(salary.timesheet_month, currentDate)

  if (!contractVerified && salary.payroll_source !== 'MANUAL') {
    const salaryRange = getMonthRange(salary.timesheet_month)

    const payableContract = await transaction.hrmstaffcontract.findFirst({
      where: {
        staff_id: salary.staff_id,
        ...payrollPeriodContractWhere(salaryRange)
      },
      select: { id: true }
    })

    if (!payableContract) return { error: 'CONTRACT_PAYROLL_FROZEN', salary }
  }

  const settlement = await applyPayrollLoanDeductions(transaction, salary, context.session.user.id, executionTimestamp)

  const appliedDeduction = settlement.appliedDeduction

  // The salary snapshot is immutable after generation. Loan recovery is
  // separately journalled; it must not restate this historical payroll value.
  const afnPayout = salary.amount_base

  // Payroll cash is paid and posted in AFN, but the USD/AFN quote must remain
  // the salary's locked quote.  Using `1` here made historical USD views
  // interpret AFN as USD (for example, 6,750 AFN appeared as $6,750).
  const payoutExchangeRate = salary.exchange_rate
  const paymentDescription = `${salary.payroll_source === 'MANUAL' ? 'Manual salary settlement' : 'Payroll disbursement'} for ${fullName(salary.staff)}`

  const updated = await transaction.financesalary.update({
    where: { id: salary.id },
    data: {
      status: 'PAID',
      payment_date: executionTimestamp,
      processed_by_id: processor?.id || null,
      payment_method_id: paymentMethodId,
      loan_deduction: new Prisma.Decimal(appliedDeduction),
      fx_snapshot_at: salary.fx_snapshot_at || executionTimestamp,
      loan_status: appliedDeduction > 0.005 ? 'DEDUCTED' : 'NOT_APPLICABLE'
    },
    select: salarySelect
  })

  await transaction.projectcommission.updateMany({
    where: { finance_salary_id: salary.id, status: 'INCLUDED' },
    data: { status: 'PAID' }
  })

  const expense = await transaction.financeexpense.create({
    data: {
      voucher_number: `EXP-${String(executionTimestamp.getUTCFullYear()).slice(-2).padStart(2, '0')}-${salary.id.slice(-8).toUpperCase()}`,
      payroll_salary_id: salary.id,
      spent_by_id: processor?.id || null,
      approved_by_id: processor?.id || null,
      processed_by_id: processor?.id || null,
      payment_method_id: paymentMethodId,
      vendor_payee: fullName(salary.staff),
      approval_status: 'PAID',
      approved_at: executionTimestamp,
      paid_at: executionTimestamp,
      expense_date: executionTimestamp,
      details: `${paymentDescription} (${salary.timesheet_month})`,
      expense_type_id: expenseTypeId,
      quantity: 1,
      unit_price: afnPayout,
      sub_total: afnPayout,
      currency: 'AFN',
      exchange_rate: payoutExchangeRate,
      fx_snapshot_at: executionTimestamp,
      amount_base: afnPayout
    },
    select: { id: true }
  })

  await postBalancedJournal(transaction, {
    sourceType: 'PAYROLL_DISBURSEMENT',
    sourceId: salary.id,
    currency: 'AFN',
    exchangeRate: payoutExchangeRate,
    entryDate: executionTimestamp,
    description: paymentDescription,
    postedByUserId: context.session.user.id,
    lines: [
      {
        expenseId: expense.id,
        accountCode: 'EXPENSE-OVERHEAD',
        debitAmount: afnPayout,
        debitBase: afnPayout,
        description: paymentDescription
      },
      {
        expenseId: expense.id,
        accountCode: cashAccountCode(paymentMethod),
        creditAmount: afnPayout,
        creditBase: afnPayout,
        description: `${paymentDescription} via ${paymentMethod?.label || 'payment method'}`
      }
    ]
  })

  await transaction.auditlog.create({
    data: {
      user_id: context.session.user.id,
      action: 'FINANCE_SALARY_PAID',
      module: 'FINANCE',
      details: {
        salaryId: salary.id,
        staffId: salary.staff_id,
        processedByStaffId: processor?.id || null,
        executedByUserId: context.session.user.id,
        executedByName: context.session.user.name || null,
        executedByEmail: context.session.user.email || null,
        expenseId: expense.id,
        payoutAfn: afnPayout.toFixed(2),
        fxRate: salary.exchange_rate.toFixed(4),
        fxSnapshotAt: executionTimestamp.toISOString(),
        payrollSource: salary.payroll_source,
        earlyExecution,
        executionDate: currentDate,
        loanDeductions: settlement.appliedLoans
      }
    }
  })

  return { salary: updated }
}

export const markSalaryPaid = async (salaryId, payload = {}) => {
  const context = await getContext(payload, PAY_PERMISSIONS)

  if (!context.authorized) return { success: false, code: context.code, error: context.error }

  const id = normalizeId(salaryId)
  const paymentMethodId = normalizeId(payload.payment_method_id)

  if (!paymentMethodId)
    return { success: false, code: 'VALIDATION_ERROR', error: context.translations.validation.invalidRelation }

  try {
    const [processor, paymentMethod] = await Promise.all([
      prisma.hrmstaff.findUnique({ where: { user_id: context.session.user.id }, select: { id: true } }),
      prisma.option.findFirst({
        where: { id: paymentMethodId, category: 'PAYMENT_METHOD', is_active: true },
        select: { id: true, label: true, value: true }
      })
    ])

    if (!paymentMethod)
      return { success: false, code: 'INVALID_RELATION', error: context.translations.validation.invalidRelation }

    const result = await prisma.$transaction(
      async transaction => {
        const salary = await transaction.financesalary.findUnique({ where: { id }, select: salarySelect })

        if (!salary) return { error: 'NOT_FOUND' }
        if (
          salary.timesheet_month > currentPayrollMonth() ||
          (salary.timesheet_month === currentPayrollMonth() && salary.payroll_source !== 'MANUAL')
        )
          return { error: 'ACTIVE_PAYROLL_PERIOD' }
        if (salary.status === 'PAID') return { error: 'ALREADY_PAID' }
        if (salary.status !== 'FINALIZED') return { error: 'NOT_FINALIZED' }

        const currentDate = getDateKeyInTimeZone('Asia/Kabul')
        const executionTimestamp = new Date()
        const expenseType = await ensurePayrollExpenseType(transaction)

        return settleSalaryPayment(transaction, {
          salary,
          processor,
          context,
          executionTimestamp,
          currentDate,
          expenseTypeId: expenseType.id,
          paymentMethodId: paymentMethod.id,
          paymentMethod
        })
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable }
    )

    if (result.error === 'NOT_FOUND')
      return { success: false, code: 'NOT_FOUND', error: context.translations.messages.notFound }
    if (result.error === 'ALREADY_PAID')
      return { success: false, code: 'ALREADY_PAID', error: context.translations.messages.alreadyPaid }
    if (result.error === 'NOT_FINALIZED')
      return {
        success: false,
        status: 400,
        code: 'PAYROLL_NOT_FINALIZED',
        error: context.translations.messages.notFinalized
      }
    if (result.error === 'ACTIVE_PAYROLL_PERIOD') return activePayrollPeriodError(context.translations)
    if (result.error === 'CONTRACT_PAYROLL_FROZEN')
      return {
        success: false,
        code: 'CONTRACT_PAYROLL_FROZEN',
        error: context.translations.messages.contractPayrollFrozen.replace(
          '{name}',
          fullName(result.salary?.staff) || context.translations.contract.missingBadge
        )
      }

    revalidateSalaryPages()

    return {
      success: true,
      data: normalizeSalary(result.salary),
      message:
        result.salary.payroll_source === 'MANUAL'
          ? context.translations.messages.manualPaid
          : context.translations.messages.paid
    }
  } catch (error) {
    console.error('Salary payment failed', { salaryId: id, error })

    return { success: false, code: 'SALARY_PAYMENT_FAILED', error: context.translations.messages.operationFailed }
  }
}

export const markAllSalariesPaid = async (month, payload = {}) => {
  const context = await getContext(payload, PAY_PERMISSIONS)

  if (!context.authorized) return { success: false, code: context.code, error: context.error }

  const validation = safeParse(financeSalaryMonthSchema(context.translations.validation), { month })

  if (!validation.success) return { success: false, code: 'VALIDATION_ERROR', error: validation.issues[0]?.message }
  if (validation.output.month > currentPayrollMonth()) return activePayrollPeriodError(context.translations)

  const isCurrentManualSettlementPeriod = validation.output.month === currentPayrollMonth()
  const paymentMethodId = normalizeId(payload.payment_method_id)

  if (!paymentMethodId)
    return { success: false, code: 'VALIDATION_ERROR', error: context.translations.validation.invalidRelation }

  try {
    const [processor, paymentMethod] = await Promise.all([
      prisma.hrmstaff.findUnique({ where: { user_id: context.session.user.id }, select: { id: true } }),
      prisma.option.findFirst({
        where: { id: paymentMethodId, category: 'PAYMENT_METHOD', is_active: true },
        select: { id: true, label: true, value: true }
      })
    ])

    if (!paymentMethod)
      return { success: false, code: 'INVALID_RELATION', error: context.translations.validation.invalidRelation }

    const result = await prisma.$transaction(
      async transaction => {
        const payroll = await transaction.financesalary.findMany({
          where: { timesheet_month: validation.output.month },
          select: salarySelect,
          orderBy: { id: 'asc' }
        })

        if (payroll.length === 0) return { error: 'NOT_FOUND' }

        if (isCurrentManualSettlementPeriod && payroll.some(salary => salary.payroll_source !== 'MANUAL')) {
          return { error: 'ACTIVE_PAYROLL_PERIOD' }
        }

        if (payroll.some(salary => salary.status !== 'FINALIZED')) return { error: 'NOT_ALL_FINALIZED' }

        const range = getMonthRange(validation.output.month)

        const payableContracts = await transaction.hrmstaffcontract.findMany({
          where: {
            staff_id: { in: payroll.map(salary => salary.staff_id) },
            ...payrollPeriodContractWhere(range)
          },
          select: { staff_id: true },
          distinct: ['staff_id']
        })

        const payableStaffIds = new Set(payableContracts.map(contract => contract.staff_id))

        const payablePayroll = payroll.filter(
          salary => salary.payroll_source === 'MANUAL' || payableStaffIds.has(salary.staff_id)
        )

        const blockedPayroll = payroll.filter(
          salary => salary.payroll_source !== 'MANUAL' && !payableStaffIds.has(salary.staff_id)
        )

        if (payablePayroll.length === 0) return { error: 'NO_PAYABLE_SALARIES', skipped: blockedPayroll.length }

        const executionTimestamp = new Date()
        const currentDate = getDateKeyInTimeZone('Asia/Kabul')
        const expenseType = await ensurePayrollExpenseType(transaction)

        for (const salary of payablePayroll) {
          const settlement = await settleSalaryPayment(transaction, {
            salary,
            processor,
            context,
            executionTimestamp,
            currentDate,
            expenseTypeId: expenseType.id,
            paymentMethodId: paymentMethod.id,
            paymentMethod,
            contractVerified: true
          })

          if (settlement.error) throw new Error(settlement.error)
        }

        await transaction.auditlog.create({
          data: {
            user_id: context.session.user.id,
            action: 'FINANCE_SALARY_BATCH_PAID',
            module: 'FINANCE',
            details: {
              timesheetMonth: validation.output.month,
              salaryIds: payablePayroll.map(salary => salary.id),
              skippedSalaryIds: blockedPayroll.map(salary => salary.id),
              count: payablePayroll.length,
              skipped: blockedPayroll.length,
              executionTimestamp: executionTimestamp.toISOString()
            }
          }
        })

        return { count: payablePayroll.length, skipped: blockedPayroll.length }
      },
      {
        isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
        maxWait: 10_000,
        timeout: 120_000
      }
    )

    if (result.error === 'NOT_FOUND') {
      return { success: false, code: 'NOT_FOUND', error: context.translations.messages.payrollNotFound }
    }

    if (result.error === 'NOT_ALL_FINALIZED') {
      return {
        success: false,
        code: 'NOT_ALL_FINALIZED',
        error: context.translations.messages.batchNotFinalized
      }
    }

    if (result.error === 'NO_PAYABLE_SALARIES') {
      return {
        success: false,
        code: 'NO_PAYABLE_SALARIES',
        error: context.translations.messages.noPayableSalaries
      }
    }

    revalidateSalaryPages()

    return {
      success: true,
      data: { count: result.count, skipped: result.skipped, month: validation.output.month },
      message: (result.skipped > 0
        ? context.translations.messages.batchPaidWithSkipped
        : context.translations.messages.batchPaid
      )
        .replace('{count}', String(result.count))
        .replace('{skipped}', String(result.skipped))
    }
  } catch (error) {
    console.error('Bulk salary payment failed', { month: validation.output.month, error })

    return { success: false, code: 'SALARY_BATCH_PAYMENT_FAILED', error: context.translations.messages.operationFailed }
  }
}

export const reverseSalaryPayment = async (salaryId, payload = {}) => {
  const context = await getContext(payload, REVERSE_PERMISSIONS)

  if (!context.authorized) return { success: false, code: context.code, error: context.error }

  const id = normalizeId(salaryId)
  const reason = typeof payload.reason === 'string' ? payload.reason.trim().slice(0, 2000) : ''

  if (!reason) return { success: false, code: 'VALIDATION_ERROR', error: context.translations.validation.required }

  try {
    await prisma.$transaction(async transaction => {
      const salary = await transaction.financesalary.findUnique({ where: { id }, select: salarySelect })

      if (!salary || salary.status !== 'PAID') throw new Error('NOT_REVERSIBLE')

      const originalExpense = await transaction.financeexpense.findUnique({
        where: { payroll_salary_id: salary.id },
        select: { id: true }
      })

      // A paid salary must always have its original payroll expense. Refuse a
      // partial reversal rather than creating an unlinked accounting record.
      if (!originalExpense) throw new Error('PAYROLL_EXPENSE_NOT_FOUND')

      const repayments = await transaction.loanrepayment.findMany({
        where: { source: 'SALARY_DEDUCTION', reference_id: salary.id },
        select: {
          id: true,
          loan_id: true,
          amount: true,
          currency: true,
          exchange_rate: true,
          amount_base: true,
          payment_method_id: true,
          loan: { select: { status: { select: { value: true } } } }
        }
      })

      const activeLoanStatus = repayments.length
        ? await transaction.option.findFirst({
            where: { category: 'LOAN_STATUS', value: 'ACTIVE', is_active: true },
            select: { id: true }
          })
        : null

      for (const repayment of repayments) {
        const repaymentJournal = await transaction.generalledgerjournal.findFirst({
          where: { source_type: 'LOAN_REPAYMENT', source_id: repayment.id },
          select: { id: true },
          orderBy: { created_at: 'desc' }
        })

        if (repaymentJournal) {
          await postReversingJournal(transaction, {
            sourceJournalId: repaymentJournal.id,
            sourceType: 'LOAN_REPAYMENT_REVERSAL',
            sourceId: `REV-${repayment.id}`,
            entryDate: new Date(),
            description: `Payroll loan recovery reversal for ${salary.timesheet_month}: ${reason}`,
            postedByUserId: context.session.user.id,
            loanId: repayment.loan_id
          })
        }

        await transaction.financeloan.update({
          where: { id: repayment.loan_id },
          data: {
            repaid_amount: { decrement: repayment.amount },
            remaining_balance: { increment: repayment.amount },
            ...(['PAID_OFF', 'REPAID'].includes(repayment.loan.status.value) && activeLoanStatus
              ? { status_id: activeLoanStatus.id }
              : {})
          }
        })
        await transaction.loanrepayment.create({
          data: {
            loan_id: repayment.loan_id,
            amount: repayment.amount.negated(),
            repayment_date: new Date(),
            payment_method_id: repayment.payment_method_id,
            source: 'REVERSAL',
            reference_id: repayment.id,
            reversal_of_id: repayment.id,
            currency: repayment.currency,
            exchange_rate: repayment.exchange_rate,
            amount_base: repayment.amount_base.negated(),
            created_by_user_id: context.session.user.id,
            notes: `Reversal of salary deduction ${repayment.id}: ${reason}`
          }
        })
      }

      const reversalExpense = await transaction.financeexpense.create({
        data: {
          voucher_number: `REV-SAL-${salary.id.slice(-8).toUpperCase()}`,
          reversal_of_id: originalExpense.id,
          vendor_payee: fullName(salary.staff),
          approval_status: 'PAID',
          approved_at: new Date(),
          paid_at: new Date(),
          reversal_reason: reason,
          is_reversal: true,
          expense_date: new Date(),
          details: `Salary reversal for ${salary.timesheet_month}: ${reason}`,
          expense_type_id: (await ensurePayrollExpenseType(transaction)).id,
          quantity: 1,
          unit_price: salary.payable_amount.negated(),
          sub_total: salary.payable_amount.negated(),
          currency: salary.currency,
          exchange_rate: salary.exchange_rate,
          amount_base: salary.amount_base.negated()
        },
        select: { id: true }
      })

      const paymentMethod = await transaction.option.findFirst({
        where: { id: salary.payment_method_id || undefined, category: 'PAYMENT_METHOD' },
        select: { id: true, label: true, value: true }
      })

      const originalJournal = await transaction.generalledgerjournal.findFirst({
        where: { source_type: 'PAYROLL_DISBURSEMENT', source_id: salary.id },
        select: { id: true },
        orderBy: { created_at: 'desc' }
      })

      if (!paymentMethod) throw new Error('PAYMENT_METHOD_REQUIRED')
      await postBalancedJournal(transaction, {
        sourceType: 'PAYROLL_REVERSAL',
        sourceId: reversalExpense.id,

        // The original payroll disbursement is an AFN cash journal, so its
        // reversal must mirror both its transaction-currency amounts and its
        // locked USD/AFN quote.
        currency: 'AFN',
        exchangeRate: salary.exchange_rate,
        entryDate: new Date(),
        description: `Salary reversal for ${fullName(salary.staff)}: ${reason}`,
        postedByUserId: context.session.user.id,
        reversalOfJournalId: originalJournal?.id || null,
        lines: [
          {
            expenseId: reversalExpense.id,
            accountCode: cashAccountCode(paymentMethod),
            debitAmount: salary.amount_base,
            debitBase: salary.amount_base,
            description: `Salary refund via ${paymentMethod.label}`
          },
          {
            expenseId: reversalExpense.id,
            accountCode: PAYROLL_LEDGER_ACCOUNT,
            creditAmount: salary.amount_base,
            creditBase: salary.amount_base,
            description: `Salary reversal for ${fullName(salary.staff)}: ${reason}`
          }
        ]
      })

      await transaction.financesalary.update({
        where: { id: salary.id },
        data: { status: 'REVERSED', reversal_reason: reason }
      })
      await transaction.projectcommission.updateMany({
        where: { finance_salary_id: salary.id, status: 'PAID' },
        data: { status: 'REVERSED', reversal_reason: reason }
      })
      await transaction.auditlog.create({
        data: {
          user_id: context.session.user.id,
          action: 'FINANCE_SALARY_REVERSED',
          module: 'FINANCE',
          details: {
            salaryId: salary.id,
            reason,
            originalExpenseId: originalExpense.id,
            reversalExpenseId: reversalExpense.id
          }
        }
      })
    })

    revalidateSalaryPages()

    return { success: true, message: context.translations.messages.updated }
  } catch {
    return { success: false, code: 'SALARY_REVERSAL_FAILED', error: context.translations.messages.operationFailed }
  }
}

export const deleteFinanceSalary = async (id, payload = {}) => {
  const context = await getContext(payload, DELETE_PERMISSIONS)

  if (!context.authorized) return { success: false, code: context.code, error: context.error }

  try {
    const current = await prisma.financesalary.findUnique({
      where: { id: normalizeId(id) },
      select: { id: true, status: true, staff_id: true, timesheet_month: true }
    })

    if (!current) return { success: false, code: 'NOT_FOUND', error: context.translations.messages.notFound }
    if (current.status !== PAYROLL_EDITABLE_STATUS)
      return { success: false, code: 'PAYROLL_LOCKED', error: context.translations.messages.finalizedLocked }

    const deleted = await prisma.$transaction(
      async transaction => {
        await transaction.projectcommission.updateMany({
          where: { finance_salary_id: current.id, status: 'INCLUDED' },
          data: { status: 'APPROVED', finance_salary_id: null }
        })

        const deleteResult = await transaction.financesalary.deleteMany({
          where: { id: current.id, status: PAYROLL_EDITABLE_STATUS }
        })

        if (deleteResult.count !== 1) return false

        await transaction.auditlog.create({
          data: {
            user_id: context.session.user.id,
            action: 'FINANCE_SALARY_DELETED',
            module: 'FINANCE',
            details: { salaryId: current.id, staffId: current.staff_id, timesheetMonth: current.timesheet_month }
          }
        })

        return true
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable }
    )

    if (!deleted) {
      return { success: false, code: 'PAYROLL_LOCKED', error: context.translations.messages.finalizedLocked }
    }

    revalidateSalaryPages()

    return { success: true, message: context.translations.messages.deleted }
  } catch {
    return { success: false, code: 'SALARY_DELETE_FAILED', error: context.translations.messages.operationFailed }
  }
}
