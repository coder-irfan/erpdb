'use server'

import { i18n } from '@/configs/i18n'
import { STATUS_GROUPS } from '@/data/systemStatuses'
import { authorizeAction } from '@/libs/actionAuthorization'
import { hasAgencyServices } from '@/libs/appMode'
import { getCompanySetupRecord } from '@/libs/companySetup'
import { getInventoryBalances, getStockState } from '@/libs/inventory'
import { prisma } from '@/libs/prisma'
import { formatAfghanDate, formatAfghanMonthYear } from '@/utils/afghanDate'
import { resolveDashboardPeriod } from '@/utils/dashboardPeriod'
import { hasFullAdministrationRole, hasPermission } from '@/utils/rbac'
import { roundMoney, subtractMoney, toFiniteNumber } from '@/utils/formatCurrency'

const DAY_IN_MS = 86_400_000
const CLOSED_CONTRACTS = STATUS_GROUPS.CLOSED_CONTRACT
const ACTIVE_PROJECTS = STATUS_GROUPS.ACTIVE_PROJECT
const CLOSED_TASKS = STATUS_GROUPS.CLOSED_DASHBOARD_TASK
const CLOSED_LEADS = STATUS_GROUPS.CLOSED_LEAD

const toNumber = toFiniteNumber

const round = value => roundMoney(value)
const iso = value => value?.toISOString() || null
const fullName = staff => [staff?.first_name, staff?.last_name].filter(Boolean).join(' ').trim()

const serializeForClient = value => {
  if (value === null || value === undefined || typeof value !== 'object') return value

  if (value instanceof Date) return value.toISOString()
  if (value.constructor?.name === 'Decimal') return toNumber(value)
  if (Array.isArray(value)) return value.map(serializeForClient)

  return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, serializeForClient(item)]))
}

const startOfMonth = date => new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), 1))
const startOfYear = date => new Date(Date.UTC(date.getUTCFullYear(), 0, 1))
const startOfDay = date => new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()))
const addMonths = (date, amount) => new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + amount, 1))
const addYears = (date, amount) => new Date(Date.UTC(date.getUTCFullYear() + amount, 0, 1))

const addDays = (date, amount) =>
  new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate() + amount))

const monthKey = date => `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}`
const dayKey = date => date.toISOString().slice(0, 10)
const yearKey = date => String(date.getUTCFullYear())

const dateWindow = (start, endExclusive) => ({
  ...(start && { gte: start }),
  ...(endExclusive && { lt: endExclusive })
})

const rangeWindow = range => dateWindow(range.start, range.endExclusive)
const previousRangeWindow = range => dateWindow(range.previousStart, range.previousEndExclusive)

const growth = (current, previous) => {
  if (!previous) return current ? 100 : 0

  return round(((current - previous) / Math.abs(previous)) * 100)
}

const paidBase = row => {
  const total = toNumber(row.total_amount)

  return total !== 0 ? toNumber(row.amount_base) * (toNumber(row.paid_amount) / total) : 0
}

// Dashboard totals are stored in the AFN ledger.  When the user chooses USD,
// derive it from each row's locked quote rather than today's Setup quote.
const atLockedUsd = (amountBase, exchangeRate) => {
  const rate = toNumber(exchangeRate)

  return rate > 0 ? toNumber(amountBase) / rate : 0
}

const paidUsd = row => atLockedUsd(paidBase(row), row.exchange_rate)

const outstandingBase = row => {
  const total = toNumber(row.total_amount)

  return total > 0 ? toNumber(row.amount_base) * Math.min(1, Math.max(0, toNumber(row.remind_amount) / total)) : 0
}

const outstandingUsd = row => atLockedUsd(outstandingBase(row), row.exchange_rate)

const buildPeriodBuckets = ({ range, dates = [], locale }) => {
  const validDates = dates.filter(date => date instanceof Date && !Number.isNaN(date.getTime()))

  const earliestTimestamp = validDates.reduce(
    (minimum, date) => Math.min(minimum, date.getTime()),
    Number.POSITIVE_INFINITY
  )

  const earliest = Number.isFinite(earliestTimestamp) ? new Date(earliestTimestamp) : null
  const endExclusive = range.endExclusive
  const start = range.start || earliest || addMonths(startOfMonth(endExclusive), -11)
  const spanDays = Math.max(1, Math.ceil((endExclusive.getTime() - start.getTime()) / DAY_IN_MS))
  const unit = spanDays <= 62 ? 'DAY' : spanDays <= 1095 ? 'MONTH' : 'YEAR'
  const first = unit === 'DAY' ? startOfDay(start) : unit === 'MONTH' ? startOfMonth(start) : startOfYear(start)
  const keyFor = unit === 'DAY' ? dayKey : unit === 'MONTH' ? monthKey : yearKey
  const buckets = []

  for (
    let cursor = first;
    cursor < endExclusive;
    cursor = unit === 'DAY' ? addDays(cursor, 1) : unit === 'MONTH' ? addMonths(cursor, 1) : addYears(cursor, 1)
  ) {
    buckets.push({
      key: keyFor(cursor),
      month:
        unit === 'DAY'
          ? formatAfghanDate(cursor, locale, { dateStyle: 'short', timeZone: 'UTC' })
          : unit === 'MONTH'
            ? formatAfghanMonthYear(cursor, locale, { short: true, timeZone: 'UTC' })
            : yearKey(cursor),
      income: 0,
      expense: 0,
      salary: 0,
      net: 0,
      value: 0
    })
  }

  return { buckets, keyFor }
}

const getCapabilities = session => {
  const can = (...permissions) => permissions.some(permission => hasPermission(session, permission))
  const isAdmin = hasFullAdministrationRole(session)
  const hasFullProjectAccess = can('projects:read', 'projects:write', 'projects:delete')
  const hasScopedProjectAccess = can('projects:read_assigned', 'projects:read_managed')

  const isProjectManager = !isAdmin && !hasFullProjectAccess && hasScopedProjectAccess

  // Super admins keep their full ERP access, but their landing dashboard is
  // deliberately an executive overview only. Other dashboard panels still
  // require the matching dashboard bundle, even for super admins.
  const executiveOverview = isAdmin
  const contracts = executiveOverview || can('contracts:read', 'contracts:write', 'contracts_scope:read')
  const hasFullFinanceAccess = can('finance:read', 'finance:write', 'finance:delete')

  const hasFinanceAmounts =
    hasFullFinanceAccess ||
    (hasPermission(session, 'finance_income_amounts:read') && hasPermission(session, 'finance_expense_amounts:read'))

  const hasProjectSource = hasFullProjectAccess || hasScopedProjectAccess
  const hasTaskSource = can('tasks:read', 'tasks:write', 'tasks:read_assigned', 'tasks:read_project')
  const hasAllTaskAccess = can('tasks:read', 'tasks:write')
  const hasOperationsSource = hasProjectSource && hasTaskSource
  const hasSalesSource = can('crm_lead:read')
  const hasHrmSource = can('hrm_staff:read', 'hrm_timesheet:read', 'hrm_leave:read')
  const hasPayrollSource = can('hrm_payroll:read', 'hrm_payroll:write', 'finance_salary:read')
  const hasInventorySource = can('finance_inventory:read')
  const hasInventoryQuantities = hasFullFinanceAccess || can('finance_inventory_quantities:read')
  const hasProfitabilitySource = hasProjectSource && can('projects_finance:read', 'projects_profitability:read', 'finance:read')

  // A dashboard bundle is never sufficient on its own. The user must also
  // have the source-module access that makes the underlying data visible.
  // This prevents a broad module grant from accidentally exposing a new
  // company-wide dashboard section when a role was not assigned that bundle.
  const financeSummary = executiveOverview || (can('dashboard_finance_summary:read') && hasFinanceAmounts)
  const financeDetails = executiveOverview || (can('dashboard_finance_detail:read') && hasFinanceAmounts)
  const operations = executiveOverview || (hasOperationsSource && can('dashboard_operations:read'))
  const sales = !executiveOverview && hasSalesSource && can('dashboard_sales:read')
  const workforce = !executiveOverview && hasHrmSource && can('dashboard_hr:read')
  const payroll = !executiveOverview && hasPayrollSource && can('dashboard_payroll:read')
  const inventory = !executiveOverview && hasInventorySource && hasInventoryQuantities && can('dashboard_inventory:read')
  const projectProfitability = !executiveOverview && hasProfitabilitySource && can('dashboard_project_profitability:read')

  return {
    isAdmin,
    isProjectManager,
    projectVisibility: isAdmin || hasProjectSource,
    finance: financeSummary || financeDetails,
    financeDetails,
    projects: operations,
    tasks: isAdmin || hasTaskSource,
    tasksOwnOnly: !isAdmin && !hasAllTaskAccess && hasPermission(session, 'tasks:read_assigned'),
    hrm: workforce,
    sales,
    payroll,
    inventory,
    inventoryValue: inventory && (hasFullFinanceAccess || can('finance_inventory_valuation:read')),
    projectProfitability,
    contracts,
    personal: false
  }
}

const loadFinanceAnalytics = async ({ range, locale }) => {
  const incomeSelect = {
    payment_date: true,
    income_type_id: true,
    status: true,
    total_amount: true,
    paid_amount: true,
    remind_amount: true,
    amount_base: true,
    currency: true,
    exchange_rate: true
  }

  const receivableSelect = {
    status: true,
    total_amount: true,
    paid_amount: true,
    remind_amount: true,
    amount_base: true,
    currency: true,
    exchange_rate: true
  }

  const expenseSelect = {
    paid_at: true,
    expense_type_id: true,
    payroll_salary_id: true,
    amount_base: true,
    currency: true,
    exchange_rate: true
  }

  const [income, receivables, expenses, previousIncome, previousExpenses] = await Promise.all([
    prisma.financeincome.findMany({
      where: { payment_date: rangeWindow(range), paid_amount: { not: 0 } },
      select: incomeSelect
    }),
    prisma.financeincome.findMany({ where: { created_at: rangeWindow(range) }, select: receivableSelect }),
    prisma.financeexpense.findMany({
      where: { approval_status: 'PAID', paid_at: rangeWindow(range) },
      select: expenseSelect
    }),
    range.previousStart
      ? prisma.financeincome.findMany({
          where: { payment_date: previousRangeWindow(range), paid_amount: { not: 0 } },
          select: incomeSelect
        })
      : [],
    range.previousStart
      ? prisma.financeexpense.findMany({
          where: { approval_status: 'PAID', paid_at: previousRangeWindow(range) },
          select: expenseSelect
        })
      : []
  ])

  const { buckets, keyFor } = buildPeriodBuckets({
    range,
    dates: [...income.map(row => row.payment_date), ...expenses.map(row => row.paid_at)],
    locale
  })

  const bucketMap = new Map(buckets.map(bucket => [bucket.key, bucket]))

  income.forEach(row => {
    const bucket = bucketMap.get(keyFor(row.payment_date))

    if (bucket) {
      bucket.income += paidBase(row)
      bucket.incomeUsd = (bucket.incomeUsd || 0) + paidUsd(row)
    }
  })
  expenses.forEach(row => {
    const bucket = bucketMap.get(keyFor(row.paid_at))

    if (bucket) {
      if (row.payroll_salary_id) bucket.salary += toNumber(row.amount_base)
      else bucket.expense += toNumber(row.amount_base)

      if (row.payroll_salary_id) bucket.salaryUsd = (bucket.salaryUsd || 0) + atLockedUsd(row.amount_base, row.exchange_rate)
      else bucket.expenseUsd = (bucket.expenseUsd || 0) + atLockedUsd(row.amount_base, row.exchange_rate)
    }
  })

  const cashFlow = buckets.map(({ key, value, ...bucket }) => ({
    ...bucket,
    income: round(bucket.income),
    expense: round(bucket.expense + bucket.salary),
    operatingExpense: round(bucket.expense),
    salary: round(bucket.salary),
    net: round(bucket.income - bucket.expense - bucket.salary),
    incomeUsd: round(bucket.incomeUsd || 0),
    expenseUsd: round((bucket.expenseUsd || 0) + (bucket.salaryUsd || 0)),
    operatingExpenseUsd: round(bucket.expenseUsd || 0),
    salaryUsd: round(bucket.salaryUsd || 0),
    netUsd: round((bucket.incomeUsd || 0) - (bucket.expenseUsd || 0) - (bucket.salaryUsd || 0))
  }))

  const sumAmount = rows => rows.reduce((sum, row) => sum + toNumber(row.amount_base), 0)
  const currentCollected = income.reduce((sum, row) => sum + paidBase(row), 0)
  const previousCollected = previousIncome.reduce((sum, row) => sum + paidBase(row), 0)
  const currentCollectedUsd = income.reduce((sum, row) => sum + paidUsd(row), 0)
  const previousCollectedUsd = previousIncome.reduce((sum, row) => sum + paidUsd(row), 0)

  const currentPending = receivables.reduce((sum, row) => sum + (row.status === 'PAID' ? 0 : outstandingBase(row)), 0)

  const currentPendingUsd = receivables.reduce(
    (sum, row) => sum + (row.status === 'PAID' ? 0 : outstandingUsd(row)),
    0
  )

  const currentExpense = sumAmount(expenses)
  const previousExpense = sumAmount(previousExpenses)
  const currentExpenseUsd = expenses.reduce((sum, row) => sum + atLockedUsd(row.amount_base, row.exchange_rate), 0)
  const previousExpenseUsd = previousExpenses.reduce((sum, row) => sum + atLockedUsd(row.amount_base, row.exchange_rate), 0)
  const currentNet = subtractMoney(currentCollected, currentExpense)
  const previousNet = subtractMoney(previousCollected, previousExpense)
  const currentNetUsd = subtractMoney(currentCollectedUsd, currentExpenseUsd)
  const previousNetUsd = subtractMoney(previousCollectedUsd, previousExpenseUsd)
  const incomeGroups = new Map()
  const expenseGroups = new Map()
  let payrollExpense = 0

  income.forEach(row => {
    const current = incomeGroups.get(row.income_type_id) || { afn: 0, usd: 0 }

    incomeGroups.set(row.income_type_id, { afn: current.afn + paidBase(row), usd: current.usd + paidUsd(row) })
  })
  expenses.forEach(row => {
    if (row.payroll_salary_id) payrollExpense += toNumber(row.amount_base)
    else {
      const current = expenseGroups.get(row.expense_type_id) || { afn: 0, usd: 0 }

      expenseGroups.set(row.expense_type_id, {
        afn: current.afn + toNumber(row.amount_base),
        usd: current.usd + atLockedUsd(row.amount_base, row.exchange_rate)
      })
    }
  })

  const payrollExpenseUsd = expenses
    .filter(row => row.payroll_salary_id)
    .reduce((sum, row) => sum + atLockedUsd(row.amount_base, row.exchange_rate), 0)

  const options = await prisma.option.findMany({
    where: { id: { in: [...incomeGroups.keys(), ...expenseGroups.keys()] } },
    select: { id: true, label: true, value: true, color_code: true }
  })

  const optionMap = new Map(options.map(option => [option.id, option]))

  return {
    kpis: {
      netProfit: round(currentNet),
      netProfitUsd: round(currentNetUsd),
      netGrowth: range.previousStart ? growth(currentNet, previousNet) : null,
      netGrowthUsd: range.previousStart ? growth(currentNetUsd, previousNetUsd) : null,
      revenue: round(currentCollected),
      revenueUsd: round(currentCollectedUsd),
      pendingRevenue: round(currentPending),
      pendingRevenueUsd: round(currentPendingUsd),
      revenueGrowth: range.previousStart ? growth(currentCollected, previousCollected) : null,
      revenueGrowthUsd: range.previousStart ? growth(currentCollectedUsd, previousCollectedUsd) : null,
      expenses: round(currentExpense),
      expensesUsd: round(currentExpenseUsd),
      expenseGrowth: range.previousStart ? growth(currentExpense, previousExpense) : null,
      expenseGrowthUsd: range.previousStart ? growth(currentExpenseUsd, previousExpenseUsd) : null,
      netSparkline: cashFlow.map(row => row.net),
      netSparklineUsd: cashFlow.map(row => row.netUsd),
      revenueSparkline: cashFlow.map(row => row.income),
      revenueSparklineUsd: cashFlow.map(row => row.incomeUsd),
      expenseSparkline: cashFlow.map(row => row.expense),
      expenseSparklineUsd: cashFlow.map(row => row.expenseUsd)
    },
    cashFlow,
    incomeDistribution: [...incomeGroups.entries()]
      .map(([id, value]) => ({
        id,
        label: optionMap.get(id)?.label || 'Other income',
        value: round(value.afn),
        valueUsd: round(value.usd),
        color: optionMap.get(id)?.color_code || 'primary'
      }))
      .filter(item => item.value > 0 || item.valueUsd > 0)
      .sort((left, right) => right.value - left.value),
    expenseDistribution: [
      ...[...expenseGroups.entries()].map(([id, value]) => ({
        id,
        label: optionMap.get(id)?.label || 'Operations',
        value: round(value.afn),
        valueUsd: round(value.usd),
        color: optionMap.get(id)?.color_code || 'warning'
      })),
      ...(payrollExpense > 0 || payrollExpenseUsd > 0
        ? [{ id: 'PAYROLL', label: 'Payroll', value: round(payrollExpense), valueUsd: round(payrollExpenseUsd), color: 'info' }]
        : [])
    ]
      .filter(item => item.value > 0 || item.valueUsd > 0)
      .sort((left, right) => right.value - left.value)
  }
}

const loadWorkforceSnapshot = async ({ range, locale, today }) => {
  const [active, history, todayAttendance, pendingLeave, onLeave] = await Promise.all([
    prisma.hrmstaff.count({ where: { status: 'ACTIVE' } }),
    prisma.hrmstafftimesheet.findMany({
      where: { date: rangeWindow(range), check_in_time: { not: null } },
      select: { date: true, staff_id: true }
    }),
    prisma.hrmstafftimesheet.findMany({
      where: { date: today, check_in_time: { not: null } },
      select: { staff_id: true }
    }),
    prisma.hrmstaffleave.count({ where: { status: { is: { value: 'PENDING' } } } }),
    prisma.hrmstaffleave.count({
      where: {
        start_date: { lte: today },
        end_date: { gte: today },
        status: { is: { value: 'APPROVED' } }
      }
    })
  ])

  const { buckets, keyFor } = buildPeriodBuckets({ range, dates: history.map(row => row.date), locale })
  const bucketMap = new Map(buckets.map(bucket => [bucket.key, bucket]))

  history.forEach(row => {
    const bucket = bucketMap.get(keyFor(row.date))

    if (bucket) bucket.value += 1
  })

  const checkedIn = new Set(todayAttendance.map(row => row.staff_id)).size

  return {
    active,
    checkedIn,
    attendanceRate: active ? round((checkedIn / active) * 100) : 0,
    pendingLeave,
    onLeave,
    sparkline: buckets.map(bucket => bucket.value)
  }
}

const loadOperationsAnalytics = async ({ projectWhere, taskWhere, range, locale }) => {
  const createdInRange = { created_at: rangeWindow(range) }

  const activeWhere = {
    AND: [projectWhere, { status: { is: { value: { in: ACTIVE_PROJECTS } } } }]
  }

  const taskScope = { AND: [{ project: { is: projectWhere } }, taskWhere] }

  const pendingTaskWhere = {
    AND: [taskScope, { status: { is: { value: { notIn: CLOSED_TASKS } } } }]
  }

  const [activeCount, pendingTasks, activityProjects, activityTasks] = await Promise.all([
    prisma.project.count({ where: activeWhere }),
    prisma.task.count({ where: pendingTaskWhere }),
    prisma.project.findMany({
      where: { AND: [projectWhere, createdInRange] },
      select: { created_at: true }
    }),
    prisma.task.findMany({
      where: { AND: [taskScope, createdInRange] },
      select: { created_at: true }
    })
  ])

  const { buckets, keyFor } = buildPeriodBuckets({
    range,
    dates: [...activityProjects.map(row => row.created_at), ...activityTasks.map(row => row.created_at)],
    locale
  })

  const bucketMap = new Map(buckets.map(bucket => [bucket.key, bucket]))

  ;[...activityProjects, ...activityTasks].forEach(row => {
    const bucket = bucketMap.get(keyFor(row.created_at))

    if (bucket) bucket.value += 1
  })

  return {
    activeProjects: activeCount,
    pendingTasks,
    ratio: `${activeCount}:${pendingTasks}`,
    sparkline: buckets.map(bucket => bucket.value)
  }
}

const loadSalesSnapshot = async ({ range, includeValues, today }) => {
  const activeLeadWhere = { status: { is: { value: { notIn: CLOSED_LEADS } } } }

  const [activeLeads, followUpsDue, won, closed, leads] = await Promise.all([
    prisma.crmlead.count({ where: activeLeadWhere }),
    prisma.crmlead.count({
      where: {
        ...activeLeadWhere,
        next_follow_up_date: { not: null, lte: today }
      }
    }),
    prisma.crmlead.count({
      where: { status: { is: { value: 'WON' } }, updated_at: rangeWindow(range) }
    }),
    prisma.crmlead.count({
      where: { status: { is: { value: { in: CLOSED_LEADS } } }, updated_at: rangeWindow(range) }
    }),
    prisma.crmlead.findMany({
      where: activeLeadWhere,
      select: {
        amount_base: true,
        exchange_rate: true,
        status: { select: { label: true, value: true, color_code: true } }
      }
    })
  ])

  const statusGroups = new Map()

  leads.forEach(lead => {
    const key = lead.status?.value || 'OTHER'

    const current = statusGroups.get(key) || {
      id: key,
      label: lead.status?.label || key,
      value: 0,
      color: lead.status?.color_code || 'primary'
    }

    current.value += 1
    statusGroups.set(key, current)
  })

  const pipeline = includeValues
    ? leads.reduce(
        (totals, lead) => ({
          value: totals.value + toNumber(lead.amount_base),
          valueUsd: totals.valueUsd + atLockedUsd(lead.amount_base, lead.exchange_rate)
        }),
        { value: 0, valueUsd: 0 }
      )
    : null

  return {
    activeLeads,
    followUpsDue,
    won,
    winRate: closed ? round((won / closed) * 100) : 0,
    pipeline: pipeline && { value: round(pipeline.value), valueUsd: round(pipeline.valueUsd) },
    statusDistribution: [...statusGroups.values()].sort((left, right) => right.value - left.value)
  }
}

const loadPayrollSnapshot = async ({ range }) => {
  const rows = await prisma.financesalary.findMany({
    where: { created_at: rangeWindow(range) },
    select: { status: true, needs_recalculation: true }
  })

  return rows.reduce(
    (summary, row) => {
      summary.total += 1
      if (row.status === 'DRAFT') summary.draft += 1
      if (row.status === 'FINALIZED') summary.finalized += 1
      if (row.status === 'PAID') summary.paid += 1
      if (row.needs_recalculation) summary.needsRecalculation += 1

      return summary
    },
    { total: 0, draft: 0, finalized: 0, paid: 0, needsRecalculation: 0 }
  )
}

const loadInventorySnapshot = async ({ range, includeValue }) => {
  const [items, movements, pendingHandovers] = await Promise.all([
    prisma.inventory.findMany({
      select: { id: true, quantity_in_stock: true, reorder_level: true, amount_base: true, exchange_rate: true }
    }),
    prisma.inventorymovement.count({ where: { occurred_at: rangeWindow(range) } }),
    prisma.assethandover.count({ where: { status: 'PENDING' } })
  ])

  const balances = await getInventoryBalances(
    prisma,
    items.map(item => item.id)
  )

  const summary = items.reduce(
    (totals, item) => {
      const quantity = balances.get(item.id) ?? item.quantity_in_stock
      const state = getStockState({ ...item, quantity_in_stock: quantity })
      const itemValue = toNumber(item.amount_base) * quantity

      totals.availableUnits += quantity
      if (state === 'LOW_STOCK') totals.lowStock += 1
      if (state === 'OUT_OF_STOCK') totals.outOfStock += 1

      if (includeValue) {
        totals.value += itemValue
        totals.valueUsd += atLockedUsd(itemValue, item.exchange_rate)
      }

      return totals
    },
    { itemCount: items.length, availableUnits: 0, lowStock: 0, outOfStock: 0, value: 0, valueUsd: 0 }
  )

  return {
    ...summary,
    movements,
    pendingHandovers,
    value: includeValue ? round(summary.value) : null,
    valueUsd: includeValue ? round(summary.valueUsd) : null
  }
}

const loadProjectProfitability = async ({ projectWhere, range }) => {
  const projects = await prisma.project.findMany({
    where: projectWhere,
    select: { id: true, project_code: true, title: true }
  })

  if (!projects.length) return { margin: 0, marginUsd: 0, projects: [] }

  const projectIds = projects.map(project => project.id)

  const [income, expenses] = await Promise.all([
    prisma.financeincome.findMany({
      where: { project_id: { in: projectIds }, payment_date: rangeWindow(range), paid_amount: { not: 0 } },
      select: { project_id: true, total_amount: true, paid_amount: true, amount_base: true, exchange_rate: true }
    }),
    prisma.financeexpense.findMany({
      where: {
        project_id: { in: projectIds },
        approval_status: 'PAID',
        paid_at: rangeWindow(range),
        is_inventory_allocation: false
      },
      select: { project_id: true, amount_base: true, exchange_rate: true }
    })
  ])

  const totalsByProject = new Map(projects.map(project => [project.id, { income: 0, incomeUsd: 0, expenses: 0, expensesUsd: 0 }]))

  income.forEach(row => {
    const totals = totalsByProject.get(row.project_id)

    if (!totals) return
    totals.income += paidBase(row)
    totals.incomeUsd += paidUsd(row)
  })
  expenses.forEach(row => {
    const totals = totalsByProject.get(row.project_id)

    if (!totals) return
    totals.expenses += toNumber(row.amount_base)
    totals.expensesUsd += atLockedUsd(row.amount_base, row.exchange_rate)
  })

  const rows = projects
    .map(project => {
      const totals = totalsByProject.get(project.id)

      return {
        id: project.id,
        title: project.title,
        reference: project.project_code,
        margin: round(totals.income - totals.expenses),
        marginUsd: round(totals.incomeUsd - totals.expensesUsd)
      }
    })
    .filter(project => project.margin !== 0 || project.marginUsd !== 0)
    .sort((left, right) => right.margin - left.margin)

  return {
    margin: round(rows.reduce((sum, project) => sum + project.margin, 0)),
    marginUsd: round(rows.reduce((sum, project) => sum + project.marginUsd, 0)),
    projects: rows.slice(0, 6)
  }
}

const loadUrgentActions = async ({ capabilities, today }) => {
  const nextThirtyDays = addDays(today, 30)

  const [outstanding, expirations] = await Promise.all([
    capabilities.financeDetails
      ? prisma.financeincome.findMany({
          where: { remind_amount: { gt: 0 }, status: { not: 'PAID' } },
          take: 6,
          orderBy: [{ remind_date: 'asc' }, { created_at: 'asc' }],
          select: {
            id: true,
            name: true,
            total_amount: true,
            remind_amount: true,
            amount_base: true,
            currency: true,
            exchange_rate: true,
            remind_date: true,
            client: { select: { company_name: true, primary_contact_name: true } },
            invoice: { select: { invoice_number: true } }
          }
        })
      : [],
    capabilities.contracts
      ? prisma.contract.findMany({
          where: {
            end_date: { gte: today, lte: nextThirtyDays },
            status: { is: { value: { notIn: CLOSED_CONTRACTS } } },
            ...(!hasAgencyServices() && {
              OR: [{ service_type_id: null }, { vendor_id: { not: null } }]
            })
          },
          take: 6,
          orderBy: { end_date: 'asc' },
          select: {
            id: true,
            contract_number: true,
            title: true,
            end_date: true,
            amount_base: true,
            client: { select: { company_name: true } },
            vendor: { select: { company_name: true, contact_name: true } },
            status: { select: { label: true, value: true, color_code: true } }
          }
        })
      : []
  ])

  return {
    outstanding: outstanding.map(row => ({
      id: row.id,
      title: row.client?.company_name || row.client?.primary_contact_name || row.name,
      reference: row.invoice?.invoice_number || row.name,
      dueDate: iso(row.remind_date),
      amount: toNumber(row.remind_amount),
      amountBase: round(outstandingBase(row)),
      currency: row.currency,
      exchangeRate: toNumber(row.exchange_rate)
    })),
    contracts: expirations.map(row => ({
      id: row.id,
      contractNumber: row.contract_number,
      title: row.title,
      endDate: iso(row.end_date),
      amountBase: round(row.amount_base),
      clientName: row.client?.company_name || row.vendor?.company_name || row.vendor?.contact_name || row.title,
      status: row.status
    }))
  }
}

const loadPersonalSnapshot = async ({ staffId, today, range }) => {
  if (!staffId) return null

  const assignedTask = { assignees: { some: { staff_id: staffId } } }

  const [openTasks, overdueTasks, attendance, hours, pendingLeave, onLeave] = await Promise.all([
    prisma.task.count({
      where: { AND: [assignedTask, { status: { is: { value: { notIn: CLOSED_TASKS } } } }] }
    }),
    prisma.task.count({
      where: {
        AND: [
          assignedTask,
          { due_date: { lt: today } },
          { status: { is: { value: { notIn: CLOSED_TASKS } } } }
        ]
      }
    }),
    prisma.hrmstafftimesheet.findFirst({
      where: { staff_id: staffId, date: today },
      select: { status: true, check_in_time: true, check_out_time: true, hours_worked: true }
    }),
    prisma.hrmstafftimesheet.aggregate({
      where: { staff_id: staffId, date: rangeWindow(range) },
      _sum: { hours_worked: true }
    }),
    prisma.hrmstaffleave.count({ where: { staff_id: staffId, status: { is: { value: 'PENDING' } } } }),
    prisma.hrmstaffleave.count({
      where: {
        staff_id: staffId,
        start_date: { lte: today },
        end_date: { gte: today },
        status: { is: { value: 'APPROVED' } }
      }
    })
  ])

  return {
    openTasks,
    overdueTasks,
    attendance: attendance
      ? {
          ...attendance,
          check_in_time: iso(attendance.check_in_time),
          check_out_time: iso(attendance.check_out_time),
          hours_worked: round(attendance.hours_worked)
        }
      : null,
    periodHours: round(hours._sum.hours_worked),
    pendingLeave,
    onLeave
  }
}

export const getDashboardData = async (payload = {}) => {
  const authorization = await authorizeAction(['dashboard:read'])

  if (!authorization.authorized) return { success: false, code: authorization.code, error: authorization.error }

  const locale = i18n.locales.includes(payload.locale) ? payload.locale : i18n.defaultLocale
  const now = new Date()
  const today = startOfDay(now)
  const range = resolveDashboardPeriod(payload, now)
  const session = authorization.session
  const capabilities = getCapabilities(session)

  try {
    const [setup, staff] = await Promise.all([
      getCompanySetupRecord(),
      prisma.hrmstaff.findUnique({
        where: { user_id: session.user.id },
        select: {
          id: true,
          first_name: true,
          last_name: true,
          profile_image: true,
          position: true,
          user: { select: { image: true } }
        }
      })
    ])

    capabilities.personal =
      Boolean(staff) && (hasPermission(session, 'dashboard:read') || hasPermission(session, 'dashboard_personal:read'))

    const noRecords = { id: '__NO_DASHBOARD_RECORDS__' }

    const projectWhere = capabilities.isProjectManager
      ? staff
        ? {
            OR: [
              ...(hasPermission(session, 'projects:read_managed') ? [{ project_manager_id: staff.id }] : []),
              ...(hasPermission(session, 'projects:read_assigned') ? [{ members: { some: { staff_id: staff.id } } }] : [])
            ]
          }
        : noRecords
      : capabilities.projectVisibility
        ? {}
        : noRecords

    const taskWhere = capabilities.tasksOwnOnly
      ? staff
        ? { assignees: { some: { staff_id: staff.id } } }
        : noRecords
      : {}

    const [finance, operations, workforce, sales, payroll, inventory, profitability, urgent, personal] = await Promise.all([
      capabilities.finance ? loadFinanceAnalytics({ range, locale }) : null,
      capabilities.projects ? loadOperationsAnalytics({ projectWhere, taskWhere, range, locale }) : null,
      capabilities.hrm ? loadWorkforceSnapshot({ range, locale, today }) : null,
      capabilities.sales ? loadSalesSnapshot({ range, includeValues: hasPermission(session, 'crm_lead_value:read'), today }) : null,
      capabilities.payroll ? loadPayrollSnapshot({ range }) : null,
      capabilities.inventory ? loadInventorySnapshot({ range, includeValue: capabilities.inventoryValue }) : null,
      capabilities.projectProfitability ? loadProjectProfitability({ projectWhere, range }) : null,
      loadUrgentActions({ capabilities, today }),
      capabilities.personal ? loadPersonalSnapshot({ staffId: staff?.id, today, range }) : null
    ])

    const financeForViewer = finance
      ? {
          ...finance,
          ...(capabilities.financeDetails
            ? {}
            : { cashFlow: [], incomeDistribution: [], expenseDistribution: [] })
        }
      : null

    const data = {
      success: true,
      data: {
        locale,
        period: {
          key: range.key,
          startDate: range.startDate,
          endDate: range.endDate,
          previousStartDate: range.previousStartDate,
          previousEndDate: range.previousEndDate
        },
        generatedAt: now.toISOString(),
        company: { name: setup.company_name, currency: 'AFN' },
        user: {
          id: session.user.id,
          name: session.user.name || fullName(staff) || session.user.email,
          profile_image: staff?.profile_image || null,
          image: session.user.image || staff?.user?.image || null,
          position: staff?.position || null,
          staffId: staff?.id || null
        },
        capabilities,
        finance: financeForViewer,
        operations,
        workforce,
        sales,
        payroll,
        inventory,
        profitability,
        urgent,
        personal
      }
    }

    return serializeForClient(data)
  } catch {
    return { success: false, code: 'DASHBOARD_LOAD_FAILED', error: 'The dashboard data could not be loaded.' }
  }
}
