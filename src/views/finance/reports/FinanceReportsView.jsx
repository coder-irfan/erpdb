'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

import Button from '@mui/material/Button'
import Card from '@mui/material/Card'
import CardContent from '@mui/material/CardContent'
import MenuItem from '@mui/material/MenuItem'
import Tab from '@mui/material/Tab'
import Tabs from '@mui/material/Tabs'
import Typography from '@mui/material/Typography'
import { toast } from 'sonner'

import CustomTextField from '@core/components/mui/TextField'
import ReportStatsCards from '@/components/reports/ReportStatsCards'
import DashboardTablePagination from '@/components/table/DashboardTablePagination'
import TableFiltersPopover from '@/components/table/TableFiltersPopover'
import NativeDateTimeInput from '@/components/inputs/NativeDateTimeInput'
import PhoneNumber from '@/components/common/PhoneNumber'
import { useCurrency } from '@/contexts/CurrencyContext'
import { formatCurrency } from '@/utils/formatCurrency'

import FinanceReportCharts from './FinanceReportCharts'
import FinanceReportTable from './FinanceReportTable'
import ExpenseReportPdfModal from './ExpenseReportPdfModal'
import IncomeReportPdfModal from './IncomeReportPdfModal'
import InventoryReportPdfModal from './InventoryReportPdfModal'
import LoanReportPdfModal from './LoanReportPdfModal'
import SalaryReportPdfModal from './SalaryReportPdfModal'

const REPORT_TYPES = ['income', 'expenses', 'salary', 'inventory', 'loans']
const EMPTY_REPORT = { summary: {}, rows: [], charts: {}, display_currency: 'AFN', report_exchange_rate: null }
const toInputDate = date => date.toISOString().slice(0, 10)

const getPresetRange = preset => {
  const now = new Date()
  const year = now.getUTCFullYear()
  const month = now.getUTCMonth()

  if (preset === 'last_month') {
    return {
      start: toInputDate(new Date(Date.UTC(year, month - 1, 1))),
      end: toInputDate(new Date(Date.UTC(year, month, 0)))
    }
  }

  if (preset === 'this_quarter') {
    const quarterStart = Math.floor(month / 3) * 3

    return {
      start: toInputDate(new Date(Date.UTC(year, quarterStart, 1))),
      end: toInputDate(new Date(Date.UTC(year, quarterStart + 3, 0)))
    }
  }

  if (preset === 'this_year') return { start: `${year}-01-01`, end: `${year}-12-31` }

  return {
    start: toInputDate(new Date(Date.UTC(year, month, 1))),
    end: toInputDate(new Date(Date.UTC(year, month + 1, 0)))
  }
}

const escapeCsv = value => `"${String(value ?? '').replaceAll('"', '""')}"`

const rowCategory = (tab, row) => {
  if (tab === 'income') return row.source
  if (tab === 'expenses' || tab === 'inventory') return row.category
  if (tab === 'salary') return row.designation
  if (tab === 'loans') return row.type

  return ''
}

const FinanceReportsView = ({ locale, dictionary, setup, generatedAt, canExportCsv, canExportPdf, canPrint }) => {
  const initialRange = getPresetRange('this_year')
  const initialCurrency = 'AFN'
  const { currency: displayCurrency, setCurrency } = useCurrency()
  const [reportType, setReportType] = useState('income')
  const [incomeSection, setIncomeSection] = useState('billed')
  const [loanPortfolio, setLoanPortfolio] = useState('internal')
  const [datePreset, setDatePreset] = useState('this_year')
  const [startDate, setStartDate] = useState(initialRange.start)
  const [endDate, setEndDate] = useState(initialRange.end)
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState('')
  const [data, setData] = useState(EMPTY_REPORT)
  const [loading, setLoading] = useState(true)
  const [page, setPage] = useState(0)
  const [rowsPerPage, setRowsPerPage] = useState(10)
  const [salaryPdfOpen, setSalaryPdfOpen] = useState(false)
  const [salaryPdfGeneratedAt, setSalaryPdfGeneratedAt] = useState(null)
  const [incomePdfOpen, setIncomePdfOpen] = useState(false)
  const [incomePdfGeneratedAt, setIncomePdfGeneratedAt] = useState(null)
  const [expensePdfOpen, setExpensePdfOpen] = useState(false)
  const [expensePdfGeneratedAt, setExpensePdfGeneratedAt] = useState(null)
  const [inventoryPdfOpen, setInventoryPdfOpen] = useState(false)
  const [inventoryPdfGeneratedAt, setInventoryPdfGeneratedAt] = useState(null)
  const [loanPdfOpen, setLoanPdfOpen] = useState(false)
  const [loanPdfGeneratedAt, setLoanPdfGeneratedAt] = useState(null)
  const requestIdRef = useRef(0)

  useEffect(() => {
    if (!startDate || !endDate || startDate > endDate) return undefined

    const controller = new AbortController()
    const requestId = ++requestIdRef.current

    setLoading(true)
    fetch(
      `/api/finance/reports/${reportType}?start_date=${encodeURIComponent(startDate)}&end_date=${encodeURIComponent(endDate)}&currency=${displayCurrency}`,
      { signal: controller.signal, cache: 'no-store' }
    )
      .then(async response => {
        const payload = await response.json()

        if (!response.ok || !payload.success) throw new Error(payload.error || dictionary.messages.loadFailed)

        if (requestId === requestIdRef.current) setData(payload.data)
      })
      .catch(error => {
        if (error.name !== 'AbortError' && requestId === requestIdRef.current) {
          setData(EMPTY_REPORT)
          toast.error(error.message || dictionary.messages.loadFailed)
        }
      })
      .finally(() => {
        if (requestId === requestIdRef.current) setLoading(false)
      })

    return () => controller.abort()
  }, [dictionary.messages.loadFailed, displayCurrency, endDate, reportType, startDate])

  const activeData =
    reportType === 'loans'
      ? data.portfolios?.[loanPortfolio] || { ...EMPTY_REPORT, display_currency: data.display_currency }
      : data

  const sourceRows = useMemo(() => {
    if (reportType === 'income') {
      return incomeSection === 'collections' ? activeData.collection_rows || [] : activeData.billed_rows || []
    }

    return activeData.rows || []
  }, [activeData.billed_rows, activeData.collection_rows, activeData.rows, incomeSection, reportType])

  const categoryOptions = useMemo(
    () =>
      [
        ...new Set(
          (Array.isArray(sourceRows) ? sourceRows : [])
            .filter(Boolean)
            .map(row => rowCategory(reportType, row))
            .filter(Boolean)
        )
      ].sort(),
    [reportType, sourceRows]
  )

  const rows = useMemo(() => {
    const safeSourceRows = Array.isArray(sourceRows) ? sourceRows.filter(Boolean) : []
    const query = search.trim().toLocaleLowerCase(locale)

    return safeSourceRows.filter(row => {
      const matchesCategory = !category || rowCategory(reportType, row) === category

      const matchesSearch =
        !query ||
        Object.values(row).some(value => typeof value === 'string' && value.toLocaleLowerCase(locale).includes(query))

      return matchesCategory && matchesSearch
    })
  }, [category, locale, reportType, search, sourceRows])

  const pageRows = rows.slice(page * rowsPerPage, page * rowsPerPage + rowsPerPage)
  const activeReport = dictionary.tabs[reportType]

  const stats = useMemo(() => {
    const currency = value => formatCurrency(value, locale, displayCurrency)
    const total = field => rows.reduce((sum, row) => sum + (Number(row[field]) || 0), 0)
    const countByStatus = status => rows.filter(row => String(row.status).toUpperCase() === status).length
    const topCategory = () => {
      const totals = rows.reduce((result, row) => {
        if (String(row.status).toUpperCase() !== 'PAID' || !row.category) return result

        result.set(row.category, (result.get(row.category) || 0) + (Number(row.amount_display) || 0))

        return result
      }, new Map())

      return [...totals.entries()].sort((left, right) => right[1] - left[1])[0]?.[0] || dictionary.common.notAvailable
    }
    const unique = field => new Set(rows.map(row => row[field]).filter(Boolean)).size

    const configurations = {
      income:
        incomeSection === 'billed'
          ? [
              { label: dictionary.kpis.billedRevenue, value: currency(total('amount_display')), icon: 'tabler-file-invoice' },
              { label: dictionary.kpis.outstandingBalance, value: currency(total('outstanding_display')), icon: 'tabler-clock-dollar' },
              { label: dictionary.kpis.billedInvoices, value: rows.length, icon: 'tabler-receipt' },
              {
                label: dictionary.kpis.averageTransaction,
                value: currency(rows.length ? total('amount_display') / rows.length : 0),
                icon: 'tabler-calculator'
              }
            ]
          : [
              { label: dictionary.kpis.cashCollected, value: currency(total('amount_display')), icon: 'tabler-cash' },
              { label: dictionary.kpis.totalTransactions, value: rows.length, icon: 'tabler-receipt' },
              { label: dictionary.kpis.incomeSources, value: unique('source'), icon: 'tabler-category' },
              {
                label: dictionary.kpis.averageTransaction,
                value: currency(rows.length ? total('amount_display') / rows.length : 0),
                icon: 'tabler-calculator'
              }
            ],
      expenses: [
        {
          label: dictionary.kpis.cashOutflow,
          value: currency(rows.filter(row => String(row.status).toUpperCase() === 'PAID').reduce((sum, row) => sum + (Number(row.amount_display) || 0), 0)),
          icon: 'tabler-cash-off'
        },
        {
          label: dictionary.kpis.committedExpenses,
          value: currency(rows.filter(row => String(row.status).toUpperCase() === 'APPROVED').reduce((sum, row) => sum + (Number(row.amount_display) || 0), 0)),
          icon: 'tabler-clock-dollar'
        },
        {
          label: dictionary.kpis.topPaidExpenseCategory,
          value: topCategory(),
          icon: 'tabler-chart-pie'
        },
        { label: dictionary.kpis.paidExpenses, value: countByStatus('PAID'), icon: 'tabler-circle-check' }
      ],
      salary: [
        {
          label: dictionary.kpis.payrollDisbursed,
          value: currency(rows.filter(row => String(row.status).toUpperCase() === 'PAID').reduce((sum, row) => sum + (Number(row.net_paid) || 0), 0)),
          icon: 'tabler-cash-banknote'
        },
        {
          label: dictionary.kpis.totalDeductions,
          value: currency(total('deductions')),
          icon: 'tabler-circle-minus'
        },
        {
          label: dictionary.kpis.activeStaffPaid,
          value: new Set(rows.filter(row => String(row.status).toUpperCase() === 'PAID').map(row => row.staff?.id || row.staff_name)).size,
          icon: 'tabler-users'
        },
        { label: dictionary.kpis.payrollRecords, value: rows.length, icon: 'tabler-file-invoice' }
      ],
      inventory: [
        {
          label: dictionary.kpis.stockValuation,
          value: currency(total('total_value')),
          icon: 'tabler-building-warehouse'
        },
        { label: dictionary.kpis.lowStockCount, value: rows.filter(row => row.reorder_status !== 'IN_STOCK').length, icon: 'tabler-alert-triangle' },
        { label: dictionary.kpis.totalUnits, value: total('quantity'), icon: 'tabler-packages' }
      ],
      loans: [
        {
          label: dictionary.kpis.outstandingBalance,
          value: currency(total('remaining')),
          icon: 'tabler-clock-dollar'
        },
        {
          label: dictionary.kpis.repaymentsInPeriod,
          value: currency(total('repaid')),
          icon: 'tabler-cash-banknote'
        },
        {
          label: dictionary.kpis.issuedInPeriod,
          value: currency(rows.filter(row => row.issue_date >= startDate && row.issue_date <= endDate).reduce((sum, row) => sum + (Number(row.total) || 0), 0)),
          icon: 'tabler-cash-plus'
        },
        {
          label: dictionary.kpis.loanRecords,
          value: rows.length,
          icon: 'tabler-file-invoice'
        }
      ]
    }

    return configurations[reportType]
  }, [dictionary.common.notAvailable, dictionary.kpis, displayCurrency, endDate, incomeSection, locale, reportType, rows, startDate])

  const activeFilterCount =
    Number(Boolean(search.trim())) +
    Number(datePreset !== 'this_year') +
    Number(Boolean(category)) +
    Number(displayCurrency !== initialCurrency)

  const changePreset = preset => {
    setDatePreset(preset)
    setPage(0)

    if (preset !== 'custom') {
      const range = getPresetRange(preset)

      setStartDate(range.start)
      setEndDate(range.end)
    }
  }

  const csvRows = useMemo(() => {
    const headers = dictionary.table

    const configurations = {
      income: {
        header: [
          headers.date,
          headers.reference,
          headers.sourceCategory,
          headers.amountLocal,
          headers.baseAmountUsd,
          headers.paymentMethod,
          headers.status
        ],
        row: item => [
          item.date,
          item.reference,
          item.source,
          item.amount_local,
          item.amount_display,
          item.payment_method,
          item.status
        ]
      },
      expenses: {
        header: [
          headers.date,
          headers.expenseTitle,
          headers.category,
          headers.vendorPayee,
          headers.amount,
          headers.paymentMethod,
          headers.status
        ],
        row: item => [
          item.date,
          item.title,
          item.category,
          item.payee,
          item.amount_display,
          item.payment_method,
          item.status
        ]
      },
      salary: {
        header: [
          headers.staffName,
          headers.designation,
          headers.month,
          headers.baseSalary,
          headers.bonuses,
          headers.deductions,
          headers.netPaid,
          headers.paymentStatus
        ],
        row: item => [
          item.staff_name,
          item.designation,
          item.month,
          item.base_salary,
          item.bonus,
          item.deductions,
          item.net_paid,
          item.status
        ]
      },
      inventory: {
        header: [
          headers.sku,
          headers.itemName,
          headers.category,
          headers.inStockQty,
          headers.unitCost,
          headers.totalAssetValue,
          headers.reorderStatus
        ],
        row: item => [
          item.sku,
          item.name,
          item.category,
          item.quantity,
          item.unit_cost,
          item.total_value,
          item.reorder_status
        ]
      },
      loans: {
        header: [
          headers.loanNumber,
          headers.borrower,
          headers.loanType,
          headers.totalLoan,
          headers.repaid,
          headers.remainingBalance,
          headers.issueDate
        ],
        row: item => [
          item.loan_number,
          item.borrower,
          item.type,
          item.total,
          item.repaid,
          item.remaining,
          item.issue_date
        ]
      }
    }

    return configurations[reportType]
  }, [dictionary.table, reportType])

  const exportCsv = () => {
    const csv = [csvRows.header, ...rows.map(csvRows.row)].map(row => row.map(escapeCsv).join(',')).join('\r\n')
    const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const anchor = document.createElement('a')

    anchor.href = url
    anchor.download = `finance-${reportType}-${startDate}-${endDate}.csv`
    anchor.click()
    URL.revokeObjectURL(url)
  }

  const printReport = () => {
    if (reportType === 'income') {
      setIncomePdfGeneratedAt(new Date().toISOString())
      setIncomePdfOpen(true)

      return
    }

    if (reportType === 'expenses') {
      setExpensePdfGeneratedAt(new Date().toISOString())
      setExpensePdfOpen(true)

      return
    }

    if (reportType === 'salary') {
      setSalaryPdfGeneratedAt(new Date().toISOString())
      setSalaryPdfOpen(true)

      return
    }

    if (reportType === 'inventory') {
      setInventoryPdfGeneratedAt(new Date().toISOString())
      setInventoryPdfOpen(true)

      return
    }

    if (reportType === 'loans') {
      setLoanPdfGeneratedAt(new Date().toISOString())
      setLoanPdfOpen(true)

      return
    }
  }

  return (
    <div className='finance-report-print hrm-report-print flex flex-col gap-6'>

      <div className='report-print-header hidden border-b-2 border-black pb-5 text-black'>
        <div className='flex items-start justify-between gap-6'>
          <div>
            {setup.company_logo ? (
              <img src={setup.company_logo} alt={setup.company_name} className='max-h-16 max-w-44 object-contain' />
            ) : null}
          </div>
          <div className='text-end'>
            <Typography className='text-xl font-bold text-black'>{setup.company_name}</Typography>
            <Typography className='whitespace-pre-line text-sm text-black'>{setup.company_address}</Typography>
            <Typography className='text-sm text-black'>
              {setup.company_phone && <PhoneNumber value={setup.company_phone} withActions={false} />}
              {setup.company_phone && setup.company_email ? ' - ' : null}
              {setup.company_email}
            </Typography>
          </div>
        </div>
        <div className='mt-6 text-center'>
          <Typography component='h1' className='text-2xl font-bold text-black'>
            {activeReport.label}
          </Typography>
        </div>
      </div>

      <ReportStatsCards items={stats} loading={loading} className='print:hidden' />

      <Card className='report-table-card border border-divider/70 shadow-sm'>
        <Tabs
          value={reportType}
          variant='scrollable'
          scrollButtons='auto'
          className='no-print border-be border-divider px-3'
          onChange={(_, value) => {
            setReportType(value)
            setIncomeSection('billed')
            setCategory('')
            setData(EMPTY_REPORT)
            setLoading(true)
            setPage(0)
          }}
        >
          {REPORT_TYPES.map(type => (
            <Tab
              key={type}
              value={type}
              icon={<i className={dictionary.tabs[type].icon} />}
              iconPosition='start'
              label={dictionary.tabs[type].label}
            />
          ))}
        </Tabs>
        {(reportType === 'income' || reportType === 'loans') && (
        <CardContent className='flex flex-wrap items-center justify-between gap-2'>
          {reportType === 'income' && (
            <Tabs
              value={incomeSection}
              variant='scrollable'
              scrollButtons='auto'
              className='-mx-5 -mt-5 mb-3 w-[calc(100%+40px)] border-be border-divider px-3'
              onChange={(_, value) => {
                setIncomeSection(value)
                setCategory('')
                setPage(0)
              }}
            >
              <Tab
                value='billed'
                icon={<i className='tabler-file-invoice' />}
                iconPosition='start'
                label={dictionary.sections.billedRevenue}
              />
              <Tab
                value='collections'
                icon={<i className='tabler-cash' />}
                iconPosition='start'
                label={dictionary.sections.cashCollected}
              />
            </Tabs>
          )}
          {reportType === 'loans' && (
            <Tabs
              value={loanPortfolio}
              variant='scrollable'
              scrollButtons='auto'
              className='-mx-5 -mt-5 mb-3 w-[calc(100%+40px)] border-be border-divider px-3'
              onChange={(_, value) => {
                setLoanPortfolio(value)
                setCategory('')
                setPage(0)
              }}
            >
              <Tab
                value='internal'
                icon={<i className='tabler-user-dollar' />}
                iconPosition='start'
                label={dictionary.loanPortfolios.internal}
              />
              <Tab
                value='external'
                icon={<i className='tabler-building-bank' />}
                iconPosition='start'
                label={dictionary.loanPortfolios.external}
              />
            </Tabs>
          )}
        </CardContent>
        )}
        <CardContent className='no-print flex flex-wrap items-center justify-between gap-3 border-be border-divider'>
          <CustomTextField
            label={dictionary.filters.search}
            placeholder={dictionary.filters.searchPlaceholder}
            value={search}
            onChange={event => {
              setSearch(event.target.value)
              setPage(0)
            }}
            className='is-full sm:is-[260px]'
            slotProps={{ input: { startAdornment: <i className='tabler-search' /> } }}
          />
          <div className='grid is-full grid-cols-2 gap-2 sm:flex sm:is-auto sm:flex-wrap sm:justify-end'>
            <TableFiltersPopover activeCount={activeFilterCount} locale={locale}>
              <CustomTextField
                select
                label={dictionary.filters.dateRange}
                value={datePreset}
                onChange={event => changePreset(event.target.value)}
                className='is-full'
              >
                <MenuItem value='this_month'>{dictionary.datePresets.thisMonth}</MenuItem>
                <MenuItem value='last_month'>{dictionary.datePresets.lastMonth}</MenuItem>
                <MenuItem value='this_quarter'>{dictionary.datePresets.thisQuarter}</MenuItem>
                <MenuItem value='this_year'>{dictionary.datePresets.thisYear}</MenuItem>
                <MenuItem value='custom'>{dictionary.datePresets.custom}</MenuItem>
              </CustomTextField>
              <div className='grid grid-cols-2 gap-3'>
                <NativeDateTimeInput
                  locale={locale}
                  label={dictionary.filters.startDate}
                  value={startDate}
                  required
                  onChange={event => {
                    setStartDate(event.target.value)
                    setDatePreset('custom')
                    setPage(0)
                  }}
                  className='is-full min-is-0'
                />
                <NativeDateTimeInput
                  locale={locale}
                  label={dictionary.filters.endDate}
                  value={endDate}
                  required
                  onChange={event => {
                    setEndDate(event.target.value)
                    setDatePreset('custom')
                    setPage(0)
                  }}
                  className='is-full min-is-0'
                />
              </div>
              <CustomTextField
                select
                label={dictionary.filters.category}
                value={category}
                onChange={event => {
                  setCategory(event.target.value)
                  setPage(0)
                }}
                className='is-full'
              >
                <MenuItem value=''>{dictionary.filters.allCategories}</MenuItem>
                {categoryOptions.map(option => (
                  <MenuItem key={option} value={option}>
                    {option}
                  </MenuItem>
                ))}
              </CustomTextField>
              <CustomTextField
                select
                label={dictionary.filters.currency}
                value={displayCurrency}
                onChange={event => {
                  setCurrency(event.target.value)
                  setPage(0)
                }}
                className='is-full'
              >
                <MenuItem value='AFN'>AFN</MenuItem>
                <MenuItem value='USD'>USD</MenuItem>
              </CustomTextField>
              {activeFilterCount > 0 && (
                <Button
                  variant='tonal'
                  color='secondary'
                  onClick={() => {
                    const range = getPresetRange('this_month')

                    setSearch('')
                    setDatePreset('this_month')
                    setStartDate(range.start)
                    setEndDate(range.end)
                    setCategory('')
                    setCurrency(initialCurrency)
                    setPage(0)
                  }}
                >
                  {dictionary.filters.clear}
                </Button>
              )}
            </TableFiltersPopover>
            {canExportPdf && (
              <Button
                variant='tonal'
                color='secondary'
                startIcon={<i className='tabler-file-type-pdf' />}
                disabled={loading || rows.length === 0}
                onClick={() => printReport('pdf')}
              >
                {dictionary.actions.exportPdf}
              </Button>
            )}
            {canExportCsv && (
              <Button
                variant='tonal'
                color='secondary'
                startIcon={<i className='tabler-file-spreadsheet' />}
                disabled={loading || rows.length === 0}
                onClick={exportCsv}
              >
                {dictionary.actions.exportCsv}
              </Button>
            )}
            {canPrint && (
              <Button
                variant='contained'
                startIcon={<i className='tabler-printer' />}
                disabled={loading}
                onClick={() => printReport('print')}
              >
                {dictionary.actions.print}
              </Button>
            )}
          </div>
        </CardContent>
        <div className='screen-report-table no-scrollbar overflow-x-auto scroll-smooth'>
          <FinanceReportTable
            tab={reportType}
            rows={pageRows}
            loading={loading}
            dictionary={dictionary}
            locale={locale}
            displayCurrency={displayCurrency}
          />
        </div>
        <div className='print-report-table hidden'>
          <FinanceReportTable
            tab={reportType}
            rows={rows}
            loading={false}
            dictionary={dictionary}
            locale={locale}
            displayCurrency={displayCurrency}
          />
        </div>
        <div className='no-print'>
          <DashboardTablePagination
            count={rows.length}
            page={page}
            rowsPerPage={rowsPerPage}
            rowsPerPageOptions={[10, 25, 50]}
            rowsPerPageLabel={dictionary.pagination.rowsPerPage}
            ofLabel={dictionary.pagination.of}
            onPageChange={(_, nextPage) => setPage(nextPage)}
            onRowsPerPageChange={event => {
              setRowsPerPage(Number(event.target.value))
              setPage(0)
            }}
          />
        </div>
      </Card>

      <FinanceReportCharts
        tab={reportType}
        charts={activeData.charts}
        loading={loading}
        dictionary={dictionary.charts}
        locale={locale}
        currency={displayCurrency}
      />

      <SalaryReportPdfModal
        open={salaryPdfOpen}
        rows={rows}
        summary={activeData.summary}
        setup={setup}
        locale={locale}
        dictionary={dictionary}
        startDate={startDate}
        endDate={endDate}
        generatedAt={salaryPdfGeneratedAt || generatedAt}
        displayCurrency={displayCurrency}
        onClose={() => setSalaryPdfOpen(false)}
      />

      <IncomeReportPdfModal
        open={incomePdfOpen}
        rows={rows}
        summary={activeData.summary}
        setup={setup}
        locale={locale}
        dictionary={dictionary}
        startDate={startDate}
        endDate={endDate}
        displayCurrency={displayCurrency}
        generatedAt={incomePdfGeneratedAt || generatedAt}
        sectionTitle={dictionary.sections[incomeSection === 'collections' ? 'cashCollected' : 'billedRevenue']}
        onClose={() => setIncomePdfOpen(false)}
      />

      <ExpenseReportPdfModal
        open={expensePdfOpen}
        rows={rows}
        summary={activeData.summary}
        setup={setup}
        locale={locale}
        dictionary={dictionary}
        startDate={startDate}
        endDate={endDate}
        displayCurrency={displayCurrency}
        generatedAt={expensePdfGeneratedAt || generatedAt}
        onClose={() => setExpensePdfOpen(false)}
      />

      <InventoryReportPdfModal
        open={inventoryPdfOpen}
        rows={rows}
        summary={activeData.summary}
        setup={setup}
        locale={locale}
        dictionary={dictionary}
        startDate={startDate}
        endDate={endDate}
        displayCurrency={displayCurrency}
        generatedAt={inventoryPdfGeneratedAt || generatedAt}
        onClose={() => setInventoryPdfOpen(false)}
      />

      <LoanReportPdfModal
        open={loanPdfOpen}
        rows={rows}
        summary={activeData.summary}
        setup={setup}
        locale={locale}
        dictionary={dictionary}
        startDate={startDate}
        endDate={endDate}
        displayCurrency={displayCurrency}
        generatedAt={loanPdfGeneratedAt || generatedAt}
        portfolioTitle={dictionary.loanPortfolios[loanPortfolio]}
        onClose={() => setLoanPdfOpen(false)}
      />
    </div>
  )
}

export default FinanceReportsView
