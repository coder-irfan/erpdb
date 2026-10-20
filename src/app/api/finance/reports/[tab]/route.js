import { authorizeAction } from '@/libs/actionAuthorization'
import { getInventoryBalances } from '@/libs/inventory'
import { prisma } from '@/libs/prisma'
import {
  SYSTEM_BASE_CURRENCY,
  normalizeCurrency,
  normalizeToAfnDecimal,
  roundMoney,
  toMoneyDecimal,
  toFiniteNumber
} from '@/utils/formatCurrency'
import { parseUtcDate, utcDateKey } from '@/utils/utcDate'

const REPORT_TABS = new Set(['income', 'expenses', 'salary', 'inventory', 'loans'])
const REPORT_PERMISSIONS = ['finance_reports:read']

const responseError = (error, status, code) => Response.json({ success: false, error, code }, { status })
const money = value => roundMoney(value)
const dateKey = utcDateKey
const staffName = staff => (staff ? `${staff.first_name} ${staff.last_name}`.trim() : '')

const reportStaff = staff =>
  staff
    ? {
        id: staff.id,
        first_name: staff.first_name,
        last_name: staff.last_name,
        full_name: staffName(staff),
        email: staff.email || '',
        position: staff.position || '',
        profile_image: staff.profile_image || null,
        image: staff.user?.image || null
      }
    : null

const parseDate = (value, endOfDay = false) => parseUtcDate(value, { endOfDay })

const monthsBetween = (start, end) => {
  const months = []
  const cursor = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), 1))
  const last = new Date(Date.UTC(end.getUTCFullYear(), end.getUTCMonth(), 1))

  while (cursor <= last && months.length < 120) {
    months.push(cursor.toISOString().slice(0, 7))
    cursor.setUTCMonth(cursor.getUTCMonth() + 1)
  }

  return months
}

const convertAmount = (amount, currency, lockedRate, displayCurrency, amountBase = null) => {
  // Historical reports only use the stored AFN snapshot. USD presentation is
  // derived record-by-record from that snapshot and the same frozen rate.
  const afn = amountBase === null
    ? normalizeToAfnDecimal(amount, currency, lockedRate)
    : toMoneyDecimal(amountBase)

  const rate = currency === 'USD' ? toMoneyDecimal(lockedRate) : toMoneyDecimal(1)
  const display = displayCurrency === 'USD' && rate.greaterThan(0) ? afn.div(rate) : afn

  return { afn: money(afn), usd: money(display), display: money(display) }
}

const usdToDisplay = amount => amount

const optionName = option => option?.label || option?.value || ''

const paymentMethodLabel = details => {
  if (typeof details !== 'string' || !details.trim()) return ''

  try {
    const parsed = JSON.parse(details)

    return parsed?.payment_method || parsed?.paymentMethod || parsed?.method || parsed?.label || ''
  } catch {
    return details
  }
}

const addToMap = (map, key, value) => map.set(key || 'Uncategorized', (map.get(key || 'Uncategorized') || 0) + value)

const sortedMapChart = map => {
  const entries = [...map.entries()].sort(([left], [right]) => left.localeCompare(right))

  return { categories: entries.map(([key]) => key), values: entries.map(([, value]) => money(value)) }
}

const distributionChart = map => {
  const entries = [...map.entries()].sort((left, right) => right[1] - left[1])

  return { labels: entries.map(([key]) => key), series: entries.map(([, value]) => money(value)) }
}

const multiSeriesChart = series => {
  const categories = [...new Set(series.flatMap(item => [...item.values.keys()]))].sort()

  return {
    type: 'bar',
    categories,
    series: series.map(item => ({ key: item.key, data: categories.map(category => money(item.values.get(category) || 0)) }))
  }
}

const getIncomeReport = async ({ start, end, displayCurrency, reportRate }) => {
  const [invoices, collections] = await Promise.all([
    prisma.contractinvoice.findMany({
      where: { created_at: { lte: end } },
      select: {
        id: true,
        invoice_number: true,
        invoice_type: true,
        amount: true,
        amount_base: true,
        currency: true,
        exchange_rate: true,
        created_at: true,
        client: { select: { company_name: true, primary_contact_name: true } },
        contract: { select: { contract_number: true, title: true } },
        status: { select: { value: true } },
        payment_incomes: {
          where: { payment_date: { lte: end } },
          select: { paid_amount: true, amount_base: true, currency: true, exchange_rate: true, is_reversal: true, status: true }
        }
      },
      orderBy: { created_at: 'desc' }
    }),
    prisma.financeincome.findMany({
      where: {
        payment_date: { gte: start, lte: end },
        paid_amount: { gt: 0 },
        is_reversal: false,
        status: { not: 'REVERSED' }
      },
      select: {
        id: true,
        name: true,
        status: true,
        pay_details: true,
        total_amount: true,
        paid_amount: true,
        amount_base: true,
        currency: true,
        exchange_rate: true,
        payment_date: true,
        income_type: { select: { label: true, value: true } },
        payment_method: { select: { label: true, value: true } },
        client: { select: { company_name: true, primary_contact_name: true } },
        project: { select: { project_code: true, title: true } },
        contract: { select: { contract_number: true } },
        invoice: { select: { invoice_number: true } }
      },
      orderBy: { payment_date: 'desc' }
    })
  ])

  let billedAfn = 0
  let collectedAfn = 0
  let outstandingAfn = 0
  const billedMonthly = new Map()
  const collectedMonthly = new Map()
  const collectedBySource = new Map()

  const eligibleInvoices = invoices.filter(invoice => invoice.status?.value !== 'CANCELLED')

  const billedRows = eligibleInvoices
    .filter(invoice => invoice.created_at >= start && invoice.created_at <= end)
    .map(invoice => {
      const converted = convertAmount(invoice.amount, invoice.currency, invoice.exchange_rate, displayCurrency, invoice.amount_base)
      const collectedToEnd = invoice.payment_incomes
        .filter(income => !income.is_reversal && income.status !== 'REVERSED')
        .reduce(
          (total, income) =>
            total + convertAmount(income.paid_amount, income.currency, income.exchange_rate, displayCurrency, income.amount_base).display,
          0
        )
      const outstanding = Math.max(0, converted.display - collectedToEnd)

      billedAfn += converted.usd
      outstandingAfn += outstanding
      addToMap(billedMonthly, dateKey(invoice.created_at).slice(0, 7), converted.display)

      return {
        id: invoice.id,
        date: dateKey(invoice.created_at),
        reference: invoice.invoice_number,
        name: invoice.contract?.title || invoice.client?.company_name || invoice.invoice_number,
        source: invoice.invoice_type === 'DIRECT' ? 'DIRECT' : 'CONTRACT',
        source_detail: invoice.client?.company_name || invoice.client?.primary_contact_name || invoice.contract?.contract_number || '',
        amount_local: money(invoice.amount),
        currency: invoice.currency,
        exchange_rate: money(invoice.exchange_rate),
        amount_base: converted.afn,
        amount_display: converted.display,
        collected_to_end_display: money(collectedToEnd),
        outstanding_display: money(outstanding),
        payment_method: '',
        status: 'BILLED'
      }
    })

  const collectionRows = collections.map(record => {
    const collectionBase = toMoneyDecimal(record.total_amount).greaterThan(0)
      ? toMoneyDecimal(record.amount_base).mul(record.paid_amount).div(record.total_amount)
      : record.amount_base

    const converted = convertAmount(record.paid_amount, record.currency, record.exchange_rate, displayCurrency, collectionBase)
    const source = optionName(record.income_type) || 'Uncategorized'

    collectedAfn += converted.usd
    addToMap(collectedMonthly, dateKey(record.payment_date).slice(0, 7), converted.display)
    addToMap(collectedBySource, source, converted.display)

    return {
      id: record.id,
      date: dateKey(record.payment_date),
      reference:
        record.invoice?.invoice_number ||
        record.contract?.contract_number ||
        record.project?.project_code ||
        record.id.slice(-8).toUpperCase(),
      name: record.name,
      source,
      source_detail: record.client?.company_name || record.project?.title || record.client?.primary_contact_name || '',
      amount_local: money(record.paid_amount),
      currency: record.currency,
      exchange_rate: money(record.exchange_rate),
      amount_base: converted.afn,
      amount_display: converted.display,
      payment_method: optionName(record.payment_method) || paymentMethodLabel(record.pay_details),
      status: 'COLLECTED'
    }
  })

  return {
    summary: {
      billed_revenue: money(usdToDisplay(billedAfn, displayCurrency, reportRate)),
      cash_collected: money(usdToDisplay(collectedAfn, displayCurrency, reportRate)),
      outstanding_balance: money(usdToDisplay(outstandingAfn, displayCurrency, reportRate)),
      billed_count: billedRows.length,
      collection_count: collectionRows.length
    },
    rows: billedRows,
    billed_rows: billedRows,
    collection_rows: collectionRows,
    charts: {
      trend: multiSeriesChart([
        { key: 'billedRevenue', values: billedMonthly },
        { key: 'cashCollected', values: collectedMonthly }
      ]),
      distribution: { type: 'donut', ...distributionChart(collectedBySource) }
    }
  }
}

const getExpenseReport = async ({ start, end, displayCurrency, reportRate }) => {
  const records = await prisma.financeexpense.findMany({
    where: {
      is_inventory_allocation: false,
      OR: [
        { approval_status: 'PAID', paid_at: { gte: start, lte: end } },
        { approval_status: 'APPROVED', approved_at: { gte: start, lte: end } }
      ]
    },
    select: {
      id: true,
      details: true,
      expense_date: true,
      approved_at: true,
      paid_at: true,
      sub_total: true,
      amount_base: true,
      currency: true,
      exchange_rate: true,
      approval_status: true,
      vendor_payee: true,
      expense_type: { select: { label: true, value: true } },
      payment_method: { select: { label: true, value: true } },
      project: { select: { project_code: true, title: true } },
      spent_by: {
        select: {
          id: true,
          first_name: true,
          last_name: true,
          email: true,
          position: true,
          user: { select: { image: true } }
        }
      }
    },
    orderBy: { created_at: 'desc' }
  })

  let cashOutflowAfn = 0
  let committedAfn = 0
  const paidCategoryTotals = new Map()
  const paidMonthly = new Map()
  const committedMonthly = new Map()

  const rows = records.map(record => {
    const converted = convertAmount(
      record.sub_total,
      record.currency,
      record.exchange_rate,
      displayCurrency,
      record.amount_base
    )

    const category = optionName(record.expense_type) || 'Uncategorized'
    const isPaid = record.approval_status === 'PAID'
    const reportDate = isPaid ? record.paid_at : record.approved_at

    if (isPaid) {
      cashOutflowAfn += converted.usd
      addToMap(paidCategoryTotals, category, converted.display)
      addToMap(paidMonthly, dateKey(reportDate).slice(0, 7), converted.display)
    } else {
      committedAfn += converted.usd
      addToMap(committedMonthly, dateKey(reportDate).slice(0, 7), converted.display)
    }

    return {
      id: record.id,
      date: dateKey(reportDate),
      title: record.details,
      category,
      payee: record.vendor_payee || staffName(record.spent_by) || record.project?.title || '',
      staff: reportStaff(record.spent_by),
      amount_local: money(record.sub_total),
      amount_display: converted.display,
      currency: record.currency,
      exchange_rate: money(record.exchange_rate),
      payment_method: optionName(record.payment_method),
      status: record.approval_status
    }
  })

  const topCategory = [...paidCategoryTotals.entries()].sort((left, right) => right[1] - left[1])[0]?.[0] || ''

  return {
    summary: {
      cash_outflow: money(usdToDisplay(cashOutflowAfn, displayCurrency, reportRate)),
      committed_expense: money(usdToDisplay(committedAfn, displayCurrency, reportRate)),
      top_expense_category: topCategory,
      paid_count: records.filter(record => record.approval_status === 'PAID').length,
      committed_count: records.filter(record => record.approval_status === 'APPROVED').length
    },
    rows,
    charts: {
      trend: multiSeriesChart([
        { key: 'cashOutflow', values: paidMonthly },
        { key: 'committedExpenses', values: committedMonthly }
      ]),
      distribution: {
        type: 'donut',
        ...distributionChart(
          new Map([...paidCategoryTotals].map(([key, value]) => [key, usdToDisplay(value, displayCurrency, reportRate)]))
        )
      }
    }
  }
}

const getSalaryReport = async ({ start, end, displayCurrency, reportRate }) => {
  const records = await prisma.financesalary.findMany({
    where: { timesheet_month: { in: monthsBetween(start, end) } },
    select: {
      id: true,
      timesheet_month: true,
      base_salary: true,
      bonus_amount: true,
      loan_deduction: true,
      unpaid_leave_deduction: true,
      payable_amount: true,
      amount_base: true,
      currency: true,
      exchange_rate: true,
      status: true,
      staff: {
        select: {
          id: true,
          first_name: true,
          last_name: true,
          email: true,
          position: true,
          user: { select: { image: true } }
        }
      }
    },
    orderBy: { created_at: 'desc' }
  })

  let paidUsd = 0
  let deductionsUsd = 0
  const paidStaff = new Set()
  const monthlyBase = new Map()
  const monthlyBonus = new Map()
  const monthlyDeductions = new Map()

  const rows = records.map(record => {
    const base = convertAmount(record.base_salary, record.currency, record.exchange_rate, displayCurrency, reportRate)
    const bonus = convertAmount(record.bonus_amount, record.currency, record.exchange_rate, displayCurrency, reportRate)

    const totalDeduction = toFiniteNumber(record.loan_deduction) + toFiniteNumber(record.unpaid_leave_deduction)

    const deduction = convertAmount(
      totalDeduction,
      record.currency,
      record.exchange_rate,
      displayCurrency,
      reportRate
    )

    const payable = convertAmount(record.payable_amount, record.currency, record.exchange_rate, displayCurrency, record.amount_base)

    deductionsUsd += deduction.usd
    addToMap(monthlyBase, record.timesheet_month, base.display)
    addToMap(monthlyBonus, record.timesheet_month, bonus.display)
    addToMap(monthlyDeductions, record.timesheet_month, deduction.display)

    if (String(record.status).toUpperCase() === 'PAID') {
      paidUsd += payable.usd
      paidStaff.add(record.staff?.id || record.id)
    }

    return {
      id: record.id,
      staff_name: staffName(record.staff),
      designation: record.staff?.position || '',
      staff: reportStaff(record.staff),
      month: record.timesheet_month,
      currency: record.currency,
      exchange_rate: money(record.exchange_rate),
      original_base_salary: money(record.base_salary),
      original_bonus: money(record.bonus_amount),
      original_deductions: money(totalDeduction),
      original_net_paid: money(record.payable_amount),
      base_salary: base.display,
      bonus: bonus.display,
      deductions: deduction.display,
      net_paid: payable.display,
      status: record.status
    }
  })

  return {
    summary: {
      payroll_disbursed: money(usdToDisplay(paidUsd, displayCurrency, reportRate)),
      total_deductions: money(usdToDisplay(deductionsUsd, displayCurrency, reportRate)),
      active_staff_paid: paidStaff.size,
      payroll_record_count: rows.length
    },
    rows,
    charts: {
      trend: {
        type: 'bar',
        stacked: true,
        categories: sortedMapChart(monthlyBase).categories,
        series: [
          { key: 'baseSalary', data: sortedMapChart(monthlyBase).values },
          { key: 'bonuses', data: sortedMapChart(monthlyBonus).values },
          { key: 'deductions', data: sortedMapChart(monthlyDeductions).values }
        ]
      }
    }
  }
}

const getInventoryReport = async ({ end, displayCurrency, reportRate }) => {
  const records = await prisma.inventory.findMany({
    where: { created_at: { lte: end } },
    select: {
      id: true,
      sku_code: true,
      name: true,
      quantity_in_stock: true,
      unit_price: true,
      amount_base: true,
      currency: true,
      exchange_rate: true,
      reorder_level: true,
      category: { select: { label: true, value: true } },
      status: { select: { label: true, value: true } }
    },
    orderBy: { created_at: 'desc' }
  })

  const balances = await getInventoryBalances(
    prisma,
    records.map(record => record.id),
    end
  )

  const allocationExpenses = records.length
    ? await prisma.financeexpense.findMany({
        where: {
          is_inventory_allocation: true,
          approval_status: 'PAID',
          paid_at: { lte: end },
          inventory_movement: { is: { inventory_id: { in: records.map(record => record.id) }, occurred_at: { lte: end } } }
        },
        select: {
          amount_base: true,
          currency: true,
          exchange_rate: true,
          inventory_movement: { select: { inventory_id: true } }
        }
      })
    : []

  let valuationUsd = 0
  let allocatedCostAfn = 0
  let lowStockCount = 0
  let totalUnits = 0
  const categoryQuantities = new Map()

  for (const allocation of allocationExpenses) {
    allocatedCostAfn += convertAmount(0, allocation.currency, allocation.exchange_rate, displayCurrency, allocation.amount_base).display
  }

  const rows = records.map(record => {
    const quantity = balances.get(record.id) || 0
    const unit = convertAmount(record.unit_price, record.currency, record.exchange_rate, displayCurrency, record.amount_base)

    const total = convertAmount(
      toFiniteNumber(record.unit_price) * quantity,
      record.currency,
      record.exchange_rate,
      displayCurrency,
      toFiniteNumber(record.amount_base) * quantity
    )

    const lowStock = quantity <= Number(record.reorder_level || 0)

    valuationUsd += total.usd
    totalUnits += quantity
    if (lowStock) lowStockCount += 1
    addToMap(categoryQuantities, optionName(record.category), quantity)

    return {
      id: record.id,
      sku: record.sku_code,
      name: record.name,
      category: optionName(record.category),
      quantity,
      currency: record.currency,
      exchange_rate: money(record.exchange_rate),
      original_unit_cost: money(record.unit_price),
      original_total_value: money(toFiniteNumber(record.unit_price) * quantity),
      unit_cost: unit.display,
      total_value: total.display,
      reorder_level: record.reorder_level,
      reorder_status: quantity === 0 ? 'OUT_OF_STOCK' : lowStock ? 'LOW_STOCK' : 'IN_STOCK'
    }
  })

  return {
    summary: {
      stock_valuation: money(usdToDisplay(valuationUsd, displayCurrency, reportRate)),
      allocated_stock_cost: money(usdToDisplay(allocatedCostAfn, displayCurrency, reportRate)),
      low_stock_count: lowStockCount,
      total_units: money(totalUnits)
    },
    rows,
    charts: {
      trend: {
        type: 'bar',
        categories: [...rows]
          .sort((left, right) => right.total_value - left.total_value)
          .slice(0, 10)
          .map(row => row.name),
        values: [...rows]
          .sort((left, right) => right.total_value - left.total_value)
          .slice(0, 10)
          .map(row => row.total_value),
        series_key: 'stockValue'
      },
      distribution: { type: 'donut', ...distributionChart(categoryQuantities), value_kind: 'quantity' }
    }
  }
}

const getLoansReport = async ({ start, end, displayCurrency, reportRate }) => {
  const records = await prisma.financeloan.findMany({
    where: { issue_date: { lte: end } },
    select: {
      id: true,
      loan_number: true,
      loan_type: true,
      entity_name: true,
      total_amount: true,
      amount_base: true,
      currency: true,
      exchange_rate: true,
      issue_date: true,
      staff: {
        select: {
          id: true,
          first_name: true,
          last_name: true,
          profile_image: true,
          email: true,
          position: true,
          user: { select: { image: true } }
        }
      },
      status: { select: { label: true, value: true } },
      repayment_schedule: { select: { payment_amount: true } },
      repayments: {
        where: { repayment_date: { lte: end } },
        select: { amount: true, amount_base: true, currency: true, exchange_rate: true, repayment_date: true }
      }
    },
    orderBy: { created_at: 'desc' }
  })

  const createPortfolio = () => ({
    outstandingAfn: 0,
    repaymentsInRangeAfn: 0,
    issuedInRangeAfn: 0,
    rows: []
  })

  const internal = createPortfolio()
  const external = createPortfolio()

  const addToPortfolio = (portfolio, row, values) => {
    portfolio.outstandingAfn += values.remaining.usd
    portfolio.repaymentsInRangeAfn += values.repaidInRange.usd
    if (row.issue_date >= dateKey(start) && row.issue_date <= dateKey(end)) portfolio.issuedInRangeAfn += values.total.usd
    portfolio.rows.push(row)
  }

  const rows = records.flatMap(record => {
    const statusValue = String(record.status?.value || '').toUpperCase()
    const excludedStatuses = new Set(['REQUESTED', 'DRAFT', 'PENDING_APPROVAL', 'REJECTED', 'CANCELLED'])

    if (excludedStatuses.has(statusValue)) return []

    const contractualAmount =
      record.loan_type === 'CORPORATE' && record.repayment_schedule.length
        ? record.repayment_schedule.reduce((total, installment) => total + toFiniteNumber(installment.payment_amount), 0)
        : toFiniteNumber(record.total_amount)

    const repaidToDate = record.repayments.reduce((total, repayment) => total + toFiniteNumber(repayment.amount), 0)

    const repaidInRange = record.repayments
      .filter(repayment => repayment.repayment_date >= start && repayment.repayment_date <= end)
      .reduce((total, repayment) => total + toFiniteNumber(repayment.amount), 0)

    const remainingAmount = Math.max(0, contractualAmount - repaidToDate)
    const repaidToDateBase = record.repayments.reduce((total, repayment) => total + toFiniteNumber(repayment.amount_base), 0)

    const repaidInRangeBase = record.repayments
      .filter(repayment => repayment.repayment_date >= start && repayment.repayment_date <= end)
      .reduce((total, repayment) => total + toFiniteNumber(repayment.amount_base), 0)

    const repaidInRangeDisplay = record.repayments
      .filter(repayment => repayment.repayment_date >= start && repayment.repayment_date <= end)
      .reduce((total, repayment) => total + convertAmount(repayment.amount, repayment.currency, repayment.exchange_rate, displayCurrency, repayment.amount_base).display, 0)

    const remainingBase = Math.max(0, toFiniteNumber(record.amount_base) - repaidToDateBase)
    const total = convertAmount(record.total_amount, record.currency, record.exchange_rate, displayCurrency, record.amount_base)
    const repaid = { afn: money(repaidInRangeBase), usd: money(repaidInRangeDisplay), display: money(repaidInRangeDisplay) }
    const remaining = convertAmount(remainingAmount, record.currency, record.exchange_rate, displayCurrency, remainingBase)
    const status = optionName(record.status)

    const row = {
      id: record.id,
      loan_number: record.loan_number,
      borrower: staffName(record.staff) || record.entity_name || '',
      staff: reportStaff(record.staff),
      type: record.loan_type,
      portfolio: record.loan_type === 'STAFF' ? 'internal' : 'external',
      currency: record.currency,
      exchange_rate: money(record.exchange_rate),
      original_total: money(contractualAmount),
      original_repaid: money(repaidInRange),
      original_remaining: money(remainingAmount),
      total: total.display,
      repaid: repaid.display,
      remaining: remaining.display,
      issue_date: dateKey(record.issue_date),
      status
    }

    const values = { total, repaidInRange: repaid, remaining }

    addToPortfolio(record.loan_type === 'STAFF' ? internal : external, row, values)

    return [row]
  })

  const normalizePortfolio = portfolio => ({
    display_currency: displayCurrency,
    summary: {
      outstanding_balance: money(usdToDisplay(portfolio.outstandingAfn, displayCurrency, reportRate)),
      repayments_in_period: money(usdToDisplay(portfolio.repaymentsInRangeAfn, displayCurrency, reportRate)),
      issued_in_period: money(usdToDisplay(portfolio.issuedInRangeAfn, displayCurrency, reportRate)),
      loan_count: portfolio.rows.length
    },
    rows: portfolio.rows,
    charts: {
      distribution: {
          type: 'donut',
          labels: ['issued', 'repaid', 'remaining'],
          series: [portfolio.issuedInRangeAfn, portfolio.repaymentsInRangeAfn, portfolio.outstandingAfn].map(value =>
            money(usdToDisplay(value, displayCurrency, reportRate))
        )
      }
    }
  })

  return {
    summary: {
      staff_receivable_balance: money(usdToDisplay(internal.outstandingAfn, displayCurrency, reportRate)),
      company_liability_balance: money(usdToDisplay(external.outstandingAfn, displayCurrency, reportRate)),
      staff_repayments_received: money(usdToDisplay(internal.repaymentsInRangeAfn, displayCurrency, reportRate)),
      company_repayments_paid: money(usdToDisplay(external.repaymentsInRangeAfn, displayCurrency, reportRate))
    },
    rows,
    portfolios: {
      internal: normalizePortfolio(internal),
      external: normalizePortfolio(external)
    }
  }
}

const reportLoaders = {
  income: getIncomeReport,
  expenses: getExpenseReport,
  salary: getSalaryReport,
  inventory: getInventoryReport,
  loans: getLoansReport
}

export async function GET(request, context) {
  const authorization = await authorizeAction(REPORT_PERMISSIONS)

  if (!authorization.authorized) {
    return responseError(authorization.error, authorization.code === 'FORBIDDEN' ? 403 : 401, authorization.code)
  }

  const { tab } = await context.params

  if (!REPORT_TABS.has(tab)) return responseError('Unknown finance report.', 404, 'REPORT_NOT_FOUND')

  const url = new URL(request.url)
  const start = parseDate(url.searchParams.get('start_date'))
  const end = parseDate(url.searchParams.get('end_date'), true)
  const displayCurrency = normalizeCurrency(url.searchParams.get('currency') || SYSTEM_BASE_CURRENCY)

  if (!start || !end || start > end)
    return responseError('A valid report date range is required.', 400, 'INVALID_DATE_RANGE')

  try {
    const report = await reportLoaders[tab]({ start, end, displayCurrency })

    return Response.json({
      success: true,
      data: {
        tab,
        start_date: dateKey(start),
        end_date: dateKey(end),
        display_currency: displayCurrency,
        report_exchange_rate: null,
        ...report
      }
    })
  } catch (error) {
    console.error(`Finance ${tab} report failed:`, error)

    return responseError('The finance report could not be loaded.', 500, 'REPORT_LOAD_FAILED')
  }
}
