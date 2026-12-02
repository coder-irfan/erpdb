import { authorizeAction } from '@/libs/actionAuthorization'
import { getInventoryBalances } from '@/libs/inventory'
import { prisma } from '@/libs/prisma'
import { getDictionary } from '@/utils/getDictionary'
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

const REPORT_PERMISSIONS = {
  income: [
    'finance_reports:read',
    'finance_reports_cashflow:read',
    'finance_reports_income_statement:read',
    'finance_reports_receivables:read'
  ],
  expenses: ['finance_reports:read', 'finance_reports_cashflow:read', 'finance_reports_expenses:read'],
  salary: ['finance_reports:read', 'finance_reports_payroll_cost:read'],
  inventory: ['finance_reports:read', 'finance_reports_inventory_valuation:read'],
  loans: ['finance_reports:read', 'finance_reports_loan_exposure:read']
}

const SUPPORTED_LOCALES = new Set(['en', 'fa', 'ps'])
const FALLBACK_USD_AFN_RATE = 65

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
const localeFrom = value => (SUPPORTED_LOCALES.has(value) ? value : 'en')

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

/**
 * Every monetary row is stored in AFN as the immutable accounting base. When
 * a report is presented in USD, convert that AFN value with the rate captured
 * on the record. Legacy rows without a usable capture use the stored company
 * setup rate as an explicit fallback; they never use a 1:1 AFN/USD rate.
 */
const resolveHistoricRate = (lockedRate, fallbackExchangeRate) => {
  const captured = toMoneyDecimal(lockedRate)

  if (captured.greaterThan(1)) return captured

  const fallback = toMoneyDecimal(fallbackExchangeRate)

  return fallback.greaterThan(1) ? fallback : toMoneyDecimal(FALLBACK_USD_AFN_RATE)
}

const convertAmount = (amount, currency, lockedRate, displayCurrency, amountBase = null, fallbackExchangeRate) => {
  const afn = amountBase === null
    ? normalizeToAfnDecimal(amount, currency, lockedRate)
    : toMoneyDecimal(amountBase)

  const historicRate = resolveHistoricRate(lockedRate, fallbackExchangeRate)
  const display = displayCurrency === 'USD' ? afn.div(historicRate) : afn

  return {
    afn: money(afn),
    display: money(display),
    historic_rate: money(historicRate)
  }
}

const humanize = value =>
  String(value || '')
    .replaceAll(/[_-]+/g, ' ')
    .replaceAll(/([a-z])([A-Z])/g, '$1 $2')
    .toLowerCase()
    .replace(/\b\w/g, character => character.toUpperCase())

const optionName = option => option?.label || humanize(option?.value)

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

const getIncomeReport = async ({ start, end, displayCurrency, fallbackExchangeRate, dictionary }) => {
  const [invoices, collections] = await Promise.all([
    prisma.contractinvoice.findMany({
      where: { issued_date: { lte: end } },
      select: {
        id: true,
        invoice_number: true,
        invoice_type: true,
        amount: true,
        amount_base: true,
        currency: true,
        exchange_rate: true,
        issued_date: true,
        client: { select: { company_name: true, primary_contact_name: true } },
        contract: { select: { contract_number: true, title: true } },
        status: { select: { value: true } },
        payment_incomes: {
          where: { payment_date: { lte: end } },
          select: { paid_amount: true, amount_base: true, currency: true, exchange_rate: true }
        }
      },
      orderBy: { issued_date: 'desc' }
    }),
    prisma.financeincome.findMany({
      where: {
        payment_date: { gte: start, lte: end },
        paid_amount: { not: 0 }
      },
      select: {
        id: true,
        name: true,
        receipt_voucher_number: true,
        status: true,
        is_reversal: true,
        reversal_reason: true,
        reversal: { select: { id: true, receipt_voucher_number: true, reversal_reason: true, payment_date: true } },
        reversal_of: { select: { id: true, receipt_voucher_number: true, payment_date: true } },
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

  let billedRevenue = 0
  let cashCollected = 0
  let outstandingBalance = 0
  const billedMonthly = new Map()
  const collectedMonthly = new Map()
  const collectedBySource = new Map()

  const eligibleInvoices = invoices.filter(invoice => invoice.status?.value !== 'CANCELLED')

  const invoiceRows = eligibleInvoices.map(invoice => {
      const converted = convertAmount(
        invoice.amount,
        invoice.currency,
        invoice.exchange_rate,
        displayCurrency,
        invoice.amount_base,
        fallbackExchangeRate
      )

      const collectedToEnd = invoice.payment_incomes
        .reduce(
          (total, income) =>
            total +
            convertAmount(
              income.paid_amount,
              income.currency,
              income.exchange_rate,
              displayCurrency,
              income.amount_base,
              fallbackExchangeRate
            ).display,
          0
        )

      const outstanding = Math.max(0, converted.display - collectedToEnd)

      return {
        id: invoice.id,
        date: dateKey(invoice.issued_date),
        reference: invoice.invoice_number,
        name: invoice.contract?.title || invoice.client?.company_name || invoice.invoice_number,
        source:
          invoice.invoice_type === 'DIRECT'
            ? dictionary.sourceLabels?.directInvoice || 'Direct Invoice'
            : dictionary.sourceLabels?.contractInvoice || 'Contract Invoice',
        source_detail: invoice.client?.company_name || invoice.client?.primary_contact_name || invoice.contract?.contract_number || '',
        amount_local: money(invoice.amount),
        currency: invoice.currency,
        exchange_rate: converted.historic_rate,
        amount_base: converted.afn,
        amount_display: converted.display,
        collected_to_end_display: money(collectedToEnd),
        outstanding_display: money(outstanding),
        payment_method: '',
        status: 'BILLED'
      }
    })

  const billedRows = invoiceRows.filter(row => row.date >= dateKey(start) && row.date <= dateKey(end))
  const outstandingRows = invoiceRows.filter(row => row.outstanding_display > 0)

  for (const row of billedRows) {
    billedRevenue += row.amount_display
    addToMap(billedMonthly, row.date.slice(0, 7), row.amount_display)
  }

  for (const row of outstandingRows) outstandingBalance += row.outstanding_display

  const collectionRows = collections.map(record => {
    const collectionBase = toMoneyDecimal(record.total_amount).greaterThan(0)
      ? toMoneyDecimal(record.amount_base).mul(record.paid_amount).div(record.total_amount)
      : record.amount_base

    const converted = convertAmount(
      record.paid_amount,
      record.currency,
      record.exchange_rate,
      displayCurrency,
      collectionBase,
      fallbackExchangeRate
    )

    const source = optionName(record.income_type) || dictionary.sourceLabels?.uncategorized || 'Uncategorized'

    cashCollected += converted.display
    addToMap(collectedMonthly, dateKey(record.payment_date).slice(0, 7), converted.display)
    addToMap(collectedBySource, source, converted.display)

    return {
      id: record.id,
      date: dateKey(record.payment_date),
      reference:
        record.receipt_voucher_number ||
        record.invoice?.invoice_number ||
        record.contract?.contract_number ||
        record.project?.project_code ||
        record.id.slice(-8).toUpperCase(),
      name: record.name,
      source,
      source_detail: record.client?.company_name || record.project?.title || record.client?.primary_contact_name || '',
      amount_local: money(record.paid_amount),
      currency: record.currency,
      exchange_rate: converted.historic_rate,
      amount_base: converted.afn,
      amount_display: converted.display,
      payment_method: optionName(record.payment_method),
      status: record.is_reversal || record.reversal ? 'REVERSED' : 'COLLECTED',
      is_refund: record.is_reversal,
      refund_reason: record.is_reversal ? record.reversal_reason || '' : record.reversal?.reversal_reason || ''
    }
  })

  return {
    summary: {
      billed_revenue: money(billedRevenue),
      cash_collected: money(cashCollected),
      outstanding_balance: money(outstandingBalance),
      billed_count: billedRows.length,
      collection_count: collectionRows.length
    },
    rows: billedRows,
    billed_rows: billedRows,
    collection_rows: collectionRows,
    outstanding_rows: outstandingRows,
    charts: {
      trend: multiSeriesChart([
        { key: 'billedRevenue', values: billedMonthly },
        { key: 'cashCollected', values: collectedMonthly }
      ]),
      distribution: { type: 'donut', ...distributionChart(collectedBySource) }
    }
  }
}

const getExpenseReport = async ({ start, end, displayCurrency, fallbackExchangeRate }) => {
  const records = await prisma.financeexpense.findMany({
    where: {
      is_inventory_allocation: false,
      expense_date: { gte: start, lte: end },
      OR: [{ approval_status: { in: ['PAID', 'APPROVED', 'REVERSED'] } }, { is_reversal: true }]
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
      is_reversal: true,
      reversal_reason: true,
      reversal: { select: { id: true, voucher_number: true, reversal_reason: true, expense_date: true } },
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

  let cashOutflow = 0
  let committedExpense = 0
  let cashOutflowSecondary = 0
  let committedExpenseSecondary = 0
  const paidCategoryTotals = new Map()
  const paidMonthly = new Map()
  const committedMonthly = new Map()

  const rows = records
    .map(record => {
      const converted = convertAmount(
        record.sub_total,
        record.currency,
        record.exchange_rate,
        displayCurrency,
        record.amount_base,
        fallbackExchangeRate
      )

      const category = optionName(record.expense_type) || 'Uncategorized'
      const isRefund = record.is_reversal
      const isReversed = record.is_reversal || Boolean(record.reversal)
      const isPaid = record.approval_status === 'PAID'
      const reportDate = record.expense_date
      const alternateAmount = displayCurrency === 'USD' ? converted.afn : money(toMoneyDecimal(converted.afn).div(converted.historic_rate))

      if (isReversed) {
        // Refunds remain visible in the register, but do not increase cash outflow or commitments.
      } else if (isPaid) {
        cashOutflow += converted.display
        cashOutflowSecondary += alternateAmount
        addToMap(paidCategoryTotals, category, converted.display)
        addToMap(paidMonthly, dateKey(reportDate).slice(0, 7), converted.display)
      } else {
        committedExpense += converted.display
        committedExpenseSecondary += alternateAmount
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
        amount_base: converted.afn,
        amount_display: converted.display,
        currency: record.currency,
        exchange_rate: converted.historic_rate,
        payment_method: optionName(record.payment_method),
        status: record.is_reversal || record.reversal ? 'REVERSED' : record.approval_status,
        is_refund: isRefund,
        refund_reason: record.reversal_reason || record.reversal?.reversal_reason || ''
      }
    })
    .sort((left, right) => right.date.localeCompare(left.date))

  const topCategory = [...paidCategoryTotals.entries()].sort((left, right) => right[1] - left[1])[0]?.[0] || ''

  return {
    summary: {
      cash_outflow: money(cashOutflow),
      committed_expense: money(committedExpense),
      cash_outflow_secondary: money(cashOutflowSecondary),
      committed_expense_secondary: money(committedExpenseSecondary),
      top_expense_category: topCategory,
      paid_count: records.filter(record => record.approval_status === 'PAID' && !record.reversal).length,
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
          paidCategoryTotals
        )
      }
    }
  }
}

const getSalaryReport = async ({ start, end, displayCurrency, fallbackExchangeRate }) => {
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

  let payrollDisbursed = 0
  let totalDeductions = 0
  const paidStaff = new Set()
  const monthlyBase = new Map()
  const monthlyBonus = new Map()
  const monthlyDeductions = new Map()

  const rows = records.map(record => {
    const base = convertAmount(
      record.base_salary,
      record.currency,
      record.exchange_rate,
      displayCurrency,
      null,
      fallbackExchangeRate
    )

    const bonus = convertAmount(
      record.bonus_amount,
      record.currency,
      record.exchange_rate,
      displayCurrency,
      null,
      fallbackExchangeRate
    )

    const totalDeduction = toFiniteNumber(record.loan_deduction) + toFiniteNumber(record.unpaid_leave_deduction)

    const deduction = convertAmount(
      totalDeduction,
      record.currency,
      record.exchange_rate,
      displayCurrency,
      null,
      fallbackExchangeRate
    )

    const payable = convertAmount(
      record.payable_amount,
      record.currency,
      record.exchange_rate,
      displayCurrency,
      record.amount_base,
      fallbackExchangeRate
    )

    if (String(record.status).toUpperCase() === 'PAID') {
      payrollDisbursed += payable.display
      totalDeductions += deduction.display
      paidStaff.add(record.staff?.id || record.id)
      addToMap(monthlyBase, record.timesheet_month, base.display)
      addToMap(monthlyBonus, record.timesheet_month, bonus.display)
      addToMap(monthlyDeductions, record.timesheet_month, deduction.display)
    }

    return {
      id: record.id,
      staff_name: staffName(record.staff),
      designation: record.staff?.position || '',
      staff: reportStaff(record.staff),
      month: record.timesheet_month,
      currency: record.currency,
      exchange_rate: payable.historic_rate,
      original_base_salary: money(record.base_salary),
      original_bonus: money(record.bonus_amount),
      original_deductions: money(totalDeduction),
      original_net_paid: money(record.payable_amount),
      base_salary: base.display,
      base_salary_base: base.afn,
      bonus: bonus.display,
      bonus_base: bonus.afn,
      deductions: deduction.display,
      deductions_base: deduction.afn,
      net_paid: payable.display,
      net_paid_base: payable.afn,
      status: record.status
    }
  })

  return {
    summary: {
      payroll_disbursed: money(payrollDisbursed),
      total_deductions: money(totalDeductions),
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

const getInventoryReport = async ({ end, displayCurrency, fallbackExchangeRate }) => {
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

  const stockEntries = records.length
    ? await prisma.inventorymovement.findMany({
        where: {
          inventory_id: { in: records.map(record => record.id) },
          occurred_at: { lte: end },
          movement_type: { in: ['OPENING_BALANCE', 'ADDITION', 'STOCK_COUNT_ADJUSTMENT'] },
          direction: 'IN'
        },
        select: { inventory_id: true, quantity: true }
      })
    : []

  const recordedQuantities = new Map()

  for (const entry of stockEntries)
    recordedQuantities.set(entry.inventory_id, (recordedQuantities.get(entry.inventory_id) || 0) + entry.quantity)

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

  let stockValuation = 0
  let totalInventoryValue = 0
  let allocatedStockCost = 0
  let lowStockCount = 0
  let totalUnits = 0
  const categoryQuantities = new Map()
  const allocatedCostByInventoryId = new Map()

  for (const allocation of allocationExpenses) {
    const converted = convertAmount(
      0,
      allocation.currency,
      allocation.exchange_rate,
      displayCurrency,
      allocation.amount_base,
      fallbackExchangeRate
    )

    const convertedUsd = convertAmount(
      0,
      allocation.currency,
      allocation.exchange_rate,
      'USD',
      allocation.amount_base,
      fallbackExchangeRate
    )

    const inventoryId = allocation.inventory_movement.inventory_id
    const previous = allocatedCostByInventoryId.get(inventoryId) || { display: 0, base: 0, usd: 0 }

    allocatedStockCost += converted.display
    allocatedCostByInventoryId.set(inventoryId, {
      display: previous.display + converted.display,
      base: previous.base + converted.afn,
      usd: previous.usd + convertedUsd.display
    })
  }

  const rows = records.map(record => {
    const quantity = balances.get(record.id) || 0
    const recordedQuantity = recordedQuantities.get(record.id) || quantity

    const unit = convertAmount(
      record.unit_price,
      record.currency,
      record.exchange_rate,
      displayCurrency,
      record.amount_base,
      fallbackExchangeRate
    )

    const total = convertAmount(
      toFiniteNumber(record.unit_price) * quantity,
      record.currency,
      record.exchange_rate,
      displayCurrency,
      toFiniteNumber(record.amount_base) * quantity,
      fallbackExchangeRate
    )

    const totalInventory = convertAmount(
      toFiniteNumber(record.unit_price) * recordedQuantity,
      record.currency,
      record.exchange_rate,
      displayCurrency,
      toFiniteNumber(record.amount_base) * recordedQuantity,
      fallbackExchangeRate
    )

    const lowStock = quantity <= Number(record.reorder_level || 0)
    const allocatedCost = allocatedCostByInventoryId.get(record.id) || { display: 0, base: 0, usd: 0 }

    stockValuation += total.display
    totalInventoryValue += totalInventory.display
    totalUnits += quantity
    if (quantity > 0 && lowStock) lowStockCount += 1
    addToMap(categoryQuantities, optionName(record.category), quantity)

    return {
      id: record.id,
      sku: record.sku_code,
      name: record.name,
      category: optionName(record.category),
      quantity,
      currency: record.currency,
      exchange_rate: unit.historic_rate,
      unit_cost_base: unit.afn,
      total_value_base: total.afn,
      total_inventory_value_base: totalInventory.afn,
      allocated_stock_cost: money(allocatedCost.display),
      allocated_stock_cost_base: money(allocatedCost.base),
      allocated_stock_cost_usd: money(allocatedCost.usd),
      original_unit_cost: money(record.unit_price),
      original_total_value: money(toFiniteNumber(record.unit_price) * quantity),
      unit_cost: unit.display,
      total_value: total.display,
      total_inventory_value: totalInventory.display,
      reorder_level: record.reorder_level,
      reorder_status: quantity === 0 ? 'OUT_OF_STOCK' : lowStock ? 'LOW_STOCK' : 'IN_STOCK'
    }
  })

  return {
    summary: {
      stock_valuation: money(stockValuation),
      total_inventory_value: money(totalInventoryValue),
      allocated_stock_cost: money(allocatedStockCost),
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

const calculateCorporateBalance = (schedule, repaidToDate, principalAmount) => {
  let unapplied = Math.max(0, repaidToDate)
  let principalPaid = 0
  let interestPaid = 0

  for (const installment of schedule) {
    const payment = Math.max(0, toFiniteNumber(installment.payment_amount))
    const interest = Math.max(0, toFiniteNumber(installment.interest_amount))
    const principal = Math.max(0, toFiniteNumber(installment.principal_amount))
    const applied = Math.min(unapplied, payment)
    const appliedInterest = Math.min(applied, interest)
    const appliedPrincipal = Math.min(principal, Math.max(0, applied - appliedInterest))

    unapplied = Math.max(0, unapplied - applied)
    principalPaid += appliedPrincipal
    interestPaid += appliedInterest
  }

  const scheduledPrincipal = schedule.reduce((total, row) => total + Math.max(0, toFiniteNumber(row.principal_amount)), 0)
  const scheduledInterest = schedule.reduce((total, row) => total + Math.max(0, toFiniteNumber(row.interest_amount)), 0)
  const principalTotal = scheduledPrincipal || Math.max(0, principalAmount)

  return {
    principalTotal,
    interestTotal: scheduledInterest,
    principalOutstanding: Math.max(0, principalTotal - principalPaid),
    futureInterest: Math.max(0, scheduledInterest - interestPaid)
  }
}

const getLoansReport = async ({ start, end, displayCurrency, fallbackExchangeRate }) => {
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
      repayment_schedule: {
        select: { installment_number: true, principal_amount: true, interest_amount: true, payment_amount: true },
        orderBy: { installment_number: 'asc' }
      },
      repayments: {
        where: { repayment_date: { lte: end } },
        select: { amount: true, amount_base: true, currency: true, exchange_rate: true, repayment_date: true }
      }
    },
    orderBy: { created_at: 'desc' }
  })

  const createPortfolio = () => ({
    outstandingBalance: 0,
    principalOutstanding: 0,
    futureInterest: 0,
    repaymentsInPeriod: 0,
    issuedInPeriod: 0,
    rows: []
  })

  const internal = createPortfolio()
  const external = createPortfolio()
  const excludedStatuses = new Set(['REQUESTED', 'DRAFT', 'PENDING_APPROVAL', 'APPROVED', 'REJECTED', 'CANCELLED'])

  for (const record of records) {
    const statusValue = String(record.status?.value || '').toUpperCase()

    // Approved loans are activated immediately and are therefore included as ACTIVE.
    if (excludedStatuses.has(statusValue)) continue

    const repaymentsInRange = record.repayments.filter(
      repayment => repayment.repayment_date >= start && repayment.repayment_date <= end
    )

    const repaidToDate = record.repayments.reduce((total, repayment) => total + toFiniteNumber(repayment.amount), 0)
    const repaidInRange = repaymentsInRange.reduce((total, repayment) => total + toFiniteNumber(repayment.amount), 0)

    const isCorporate = record.loan_type === 'CORPORATE' && record.repayment_schedule.length > 0
    const corporateBalance = calculateCorporateBalance(record.repayment_schedule, repaidToDate, record.total_amount)

    const principalOutstanding = isCorporate
      ? corporateBalance.principalOutstanding
      : Math.max(0, toFiniteNumber(record.total_amount) - repaidToDate)

    const futureInterest = isCorporate ? corporateBalance.futureInterest : 0

    const contractualTotal = isCorporate
      ? corporateBalance.principalTotal + corporateBalance.interestTotal
      : toFiniteNumber(record.total_amount)

    const remainingAmount = principalOutstanding + futureInterest

    const principalBase =
      toFiniteNumber(record.total_amount) > 0
        ? toMoneyDecimal(record.amount_base).mul(principalOutstanding).div(record.total_amount)
        : toMoneyDecimal(0)

    const principal = convertAmount(
      principalOutstanding,
      record.currency,
      record.exchange_rate,
      displayCurrency,
      principalBase,
      fallbackExchangeRate
    )

    const interest = convertAmount(
      futureInterest,
      record.currency,
      record.exchange_rate,
      displayCurrency,
      null,
      fallbackExchangeRate
    )

    const totalPrincipal = convertAmount(
      isCorporate ? corporateBalance.principalTotal : record.total_amount,
      record.currency,
      record.exchange_rate,
      displayCurrency,
      record.amount_base,
      fallbackExchangeRate
    )

    const totalInterest = convertAmount(
      isCorporate ? corporateBalance.interestTotal : 0,
      record.currency,
      record.exchange_rate,
      displayCurrency,
      null,
      fallbackExchangeRate
    )

    const repaidDisplay = repaymentsInRange.reduce(
      (total, repayment) =>
        total +
        convertAmount(
          repayment.amount,
          repayment.currency,
          repayment.exchange_rate,
          displayCurrency,
          repayment.amount_base,
          fallbackExchangeRate
        ).display,
      0
    )

    const repaidBase = repaymentsInRange.reduce((total, repayment) => total + toFiniteNumber(repayment.amount_base), 0)

    const repaymentEvents = repaymentsInRange.map(repayment => ({
      date: dateKey(repayment.repayment_date),
      amount: money(
        convertAmount(
          repayment.amount,
          repayment.currency,
          repayment.exchange_rate,
          displayCurrency,
          repayment.amount_base,
          fallbackExchangeRate
        ).display
      )
    }))

    const portfolio = record.loan_type === 'STAFF' ? internal : external
    const totalDisplay = totalPrincipal.display + totalInterest.display
    const remainingDisplay = principal.display + interest.display

    const row = {
      id: record.id,
      loan_number: record.loan_number,
      borrower: staffName(record.staff) || record.entity_name || '',
      staff: reportStaff(record.staff),
      type: record.loan_type,
      portfolio: record.loan_type === 'STAFF' ? 'internal' : 'external',
      currency: record.currency,
      exchange_rate: totalPrincipal.historic_rate,
      original_total: money(contractualTotal),
      original_repaid: money(repaidInRange),
      original_remaining: money(remainingAmount),
      original_principal_outstanding: money(principalOutstanding),
      original_future_interest: money(futureInterest),
      total: money(totalDisplay),
      total_base: money(totalPrincipal.afn + totalInterest.afn),
      repaid: money(repaidDisplay),
      repaid_base: money(repaidBase),
      repayment_events: repaymentEvents,
      remaining: money(remainingDisplay),
      remaining_base: money(principal.afn + interest.afn),
      principal_outstanding: principal.display,
      principal_outstanding_base: principal.afn,
      future_interest: interest.display,
      future_interest_base: interest.afn,
      issue_date: dateKey(record.issue_date),
      status: optionName(record.status)
    }

    portfolio.outstandingBalance += remainingDisplay
    portfolio.principalOutstanding += principal.display
    portfolio.futureInterest += interest.display
    portfolio.repaymentsInPeriod += repaidDisplay
    if (row.issue_date >= dateKey(start) && row.issue_date <= dateKey(end)) portfolio.issuedInPeriod += totalDisplay
    portfolio.rows.push(row)
  }

  const normalizePortfolio = portfolio => ({
    display_currency: displayCurrency,
    summary: {
      outstanding_balance: money(portfolio.outstandingBalance),
      principal_outstanding: money(portfolio.principalOutstanding),
      future_interest: money(portfolio.futureInterest),
      repayments_in_period: money(portfolio.repaymentsInPeriod),
      issued_in_period: money(portfolio.issuedInPeriod),
      loan_count: portfolio.rows.length
    },
    rows: portfolio.rows,
    charts: {
      distribution: {
        type: 'donut',
        labels: ['principalOutstanding', 'futureInterest', 'repaid'],
        series: [portfolio.principalOutstanding, portfolio.futureInterest, portfolio.repaymentsInPeriod].map(money)
      }
    }
  })

  return {
    summary: {
      staff_receivable_balance: money(internal.outstandingBalance),
      company_liability_balance: money(external.outstandingBalance),
      company_principal_outstanding: money(external.principalOutstanding),
      company_future_interest: money(external.futureInterest),
      staff_repayments_received: money(internal.repaymentsInPeriod),
      company_repayments_paid: money(external.repaymentsInPeriod)
    },
    rows: [...internal.rows, ...external.rows],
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
  const url = new URL(request.url)
  const locale = localeFrom(url.searchParams.get('locale'))
  const dictionary = (await getDictionary(locale)).financeReports
  const { tab } = await context.params

  if (!REPORT_TABS.has(tab)) return responseError(dictionary.messages.reportNotFound, 404, 'REPORT_NOT_FOUND')

  const authorization = await authorizeAction(REPORT_PERMISSIONS[tab])

  if (!authorization.authorized) {
    return responseError(
      dictionary.messages.unauthorized,
      authorization.code === 'FORBIDDEN' ? 403 : 401,
      authorization.code
    )
  }

  const start = parseDate(url.searchParams.get('start_date'))
  const end = parseDate(url.searchParams.get('end_date'), true)
  const displayCurrency = normalizeCurrency(url.searchParams.get('currency') || SYSTEM_BASE_CURRENCY)

  if (!start || !end || start > end)
    return responseError(dictionary.messages.invalidDateRange, 400, 'INVALID_DATE_RANGE')

  try {
    const setup = await prisma.setup.findUnique({
      where: { scope: 'GLOBAL' },
      select: { usd_afn_exchange_rate: true }
    })

    const fallbackExchangeRate = resolveHistoricRate(setup?.usd_afn_exchange_rate, FALLBACK_USD_AFN_RATE)
    const report = await reportLoaders[tab]({ start, end, displayCurrency, fallbackExchangeRate, dictionary })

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

    return responseError(dictionary.messages.loadFailed, 500, 'REPORT_LOAD_FAILED')
  }
}
