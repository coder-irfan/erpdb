'use client'

import { useCallback, useEffect, useState } from 'react'

import Button from '@mui/material/Button'
import Alert from '@mui/material/Alert'
import Card from '@mui/material/Card'
import CardContent from '@mui/material/CardContent'
import Dialog from '@mui/material/Dialog'
import DialogContent from '@mui/material/DialogContent'
import MenuItem from '@mui/material/MenuItem'
import Typography from '@mui/material/Typography'
import { toast } from 'sonner'

import CustomTextField from '@core/components/mui/TextField'
import CustomDatePicker from '@/components/inputs/CustomDatePicker'
import {
  deleteFinanceSalary,
  finalizeMonthlyPayroll,
  getCurrentPayrollForecast,
  generateMonthlyPayroll,
  getFinanceSalaries,
  getFinanceSalaryOptions,
  markAllSalariesPaid,
  markSalaryPaid,
  rollbackFinalizedSalary,
  reverseSalaryPayment
} from '@/actions/financeSalary'
import ConfirmationDeleteModal from '@/components/dialogs/ConfirmationDeleteModal'
import DualCurrencyAmount from '@/components/currency/DualCurrencyAmount'
import LoadingButtonContent from '@/components/LoadingButtonContent'
import TableFiltersPopover from '@/components/table/TableFiltersPopover'

import FinanceSalaryAdjustmentDrawer from './FinanceSalaryAdjustmentDrawer'
import FinanceSalaryDetailModal from './FinanceSalaryDetailModal'
import FinanceSalaryForecastDialog from './FinanceSalaryForecastDialog'
import ManualSalaryDrawer from './ManualSalaryDrawer'
import FinanceSalaryPayslipModal from './FinanceSalaryPayslipModal'
import FinanceSalaryStatsCards from './FinanceSalaryStatsCards'
import FinanceSalaryTable from './FinanceSalaryTable'

const LOCALE_TAGS = { en: 'en-US', fa: 'fa-AF', ps: 'ps-AF' }

const currentMonth = () => {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Kabul',
    year: 'numeric',
    month: '2-digit'
  }).formatToParts(new Date())

  const year = parts.find(part => part.type === 'year')?.value
  const month = parts.find(part => part.type === 'month')?.value

  return `${year}-${month}`
}

const previousCompletedMonth = () => {
  const [year, month] = currentMonth().split('-').map(Number)
  const date = new Date(Date.UTC(year, month - 2, 1))

  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}`
}

const MANUAL_SALARY_CONFIRMATION_KEY = 'finance-salary-manual-confirmation'
const MANUAL_SALARY_CONFIRMATION_DURATION = 60 * 60 * 1000

const currentKabulDate = () => {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Kabul',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).formatToParts(new Date())

  const year = parts.find(part => part.type === 'year')?.value
  const month = parts.find(part => part.type === 'month')?.value
  const day = parts.find(part => part.type === 'day')?.value

  return `${year}-${month}-${day}`
}

const hasRecentManualSalaryConfirmation = () => {
  try {
    const confirmation = JSON.parse(window.localStorage.getItem(MANUAL_SALARY_CONFIRMATION_KEY) || '{}')
    const elapsed = Date.now() - Number(confirmation.timestamp)

    return (
      confirmation.date === currentKabulDate() &&
      elapsed >= 0 &&
      elapsed < MANUAL_SALARY_CONFIRMATION_DURATION
    )
  } catch {
    return false
  }
}

const EMPTY_DATA = {
  salaries: [],
  totalCount: 0,
  payoutCount: 0,
  payableCount: 0,
  blockedPaymentCount: 0,
  hasGeneratedPayroll: false,
  hasAutomaticPayroll: false,
  hasDraftPayroll: false,
  hasManualDraftPayroll: false,
  allManualPayroll: false,
  needsRecalculation: false,
  allSalariesFinalized: false,
  isPayrollFinalized: false,
  baseCurrency: 'AFN',
  summary: { total: 0, paid: 0, pending: 0, loanDeductions: 0 },
  payoutContext: {
    currentDate: null,
    isEarlyExecution: false,
    workingDaysToDate: 0,
    targetLedgerAccount: 'Payroll Expenses'
  }
}

const EMPTY_OPTIONS = {
  staff: [],
  manualStaffIds: [],
  paymentMethods: [],
  baseCurrency: 'AFN',
  exchangeRate: '65.0000',
  company: null
}

const FinanceSalaryView = ({
  locale,
  dictionary,
  canForecast,
  canGenerate,
  canCreate,
  canUpdate,
  canFinalize,
  canPay,
  canReverse,
  canDelete,
  canPrint
}) => {
  const [month, setMonth] = useState(previousCompletedMonth)
  const [searchInput, setSearchInput] = useState('')
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('')
  const [page, setPage] = useState(0)
  const [rowsPerPage, setRowsPerPage] = useState(10)
  const [data, setData] = useState(EMPTY_DATA)
  const [options, setOptions] = useState(EMPTY_OPTIONS)
  const [loading, setLoading] = useState(true)
  const [generating, setGenerating] = useState(false)
  const [finalizeConfirmationOpen, setFinalizeConfirmationOpen] = useState(false)
  const [editing, setEditing] = useState(null)
  const [detailId, setDetailId] = useState(null)
  const [printId, setPrintId] = useState(null)
  const [detailRefresh, setDetailRefresh] = useState(0)
  const [payTarget, setPayTarget] = useState(null)
  const [deleteTarget, setDeleteTarget] = useState(null)
  const [busyId, setBusyId] = useState(null)
  const [bulkPayOpen, setBulkPayOpen] = useState(false)
  const [bulkPaying, setBulkPaying] = useState(false)
  const [bulkPayError, setBulkPayError] = useState('')
  const [paymentMethodId, setPaymentMethodId] = useState('')
  const [reverseTarget, setReverseTarget] = useState(null)
  const [reverseReason, setReverseReason] = useState('')
  const [rollbackTarget, setRollbackTarget] = useState(null)
  const [forecastOpen, setForecastOpen] = useState(false)
  const [forecastLoading, setForecastLoading] = useState(false)
  const [forecast, setForecast] = useState(null)
  const [manualSalaryOpen, setManualSalaryOpen] = useState(false)
  const [manualEditing, setManualEditing] = useState(null)
  const [manualSalaryConfirmationOpen, setManualSalaryConfirmationOpen] = useState(false)

  useEffect(() => {
    if (!payTarget && !bulkPayOpen) return

    setPaymentMethodId(
      options.paymentMethods.find(method => method.is_default)?.id || options.paymentMethods[0]?.id || ''
    )
  }, [bulkPayOpen, options.paymentMethods, payTarget])

  useEffect(() => {
    const timeout = setTimeout(() => {
      setSearch(searchInput.trim())
      setPage(0)
    }, 350)

    return () => clearTimeout(timeout)
  }, [searchInput])

  const loadData = useCallback(async () => {
    setLoading(true)
    const result = await getFinanceSalaries({ month, search, status, page: page + 1, limit: rowsPerPage, locale })

    if (result.success) setData(result.data)
    else toast.error(result.error || dictionary.messages.loadFailed)
    setLoading(false)
  }, [dictionary.messages.loadFailed, locale, month, page, rowsPerPage, search, status])

  const loadOptions = useCallback(async () => {
    const result = await getFinanceSalaryOptions({ locale, month })

    if (result.success) setOptions(result.data)
    else toast.error(result.error || dictionary.messages.optionsLoadFailed)
  }, [dictionary.messages.optionsLoadFailed, locale, month])

  useEffect(() => {
    loadData()
  }, [loadData])
  useEffect(() => {
    loadOptions()
  }, [loadOptions])

  const refresh = async () => {
    await Promise.all([loadData(), loadOptions()])
    setDetailRefresh(value => value + 1)
  }

  const generate = async () => {
    setGenerating(true)
    const result = await generateMonthlyPayroll(month, { locale })

    if (result.success) {
      toast.success(result.message)

      if (page === 0) await refresh()
      else setPage(0)
    } else if (result.code === 'PAYROLL_ALREADY_GENERATED') {
      toast.warning(result.error || dictionary.messages.payrollAlreadyGenerated)
      await refresh()
    } else toast.error(result.error || dictionary.messages.operationFailed)
    setGenerating(false)
  }

  const finalize = async () => {
    setGenerating(true)
    const result = await finalizeMonthlyPayroll(month, { locale })

    if (result.success) {
      toast.success(result.message)
      await refresh()
    } else toast.error(result.error || dictionary.messages.operationFailed)
    setGenerating(false)

    return result
  }

  const openForecast = async () => {
    setForecastOpen(true)
    setForecastLoading(true)

    const result = await getCurrentPayrollForecast({ locale })

    if (result.success) setForecast(result.data)
    else {
      setForecastOpen(false)
      toast.error(result.error || dictionary.messages.operationFailed)
    }

    setForecastLoading(false)
  }

  const pay = async () => {
    if (!payTarget) return
    setBusyId(payTarget.id)

    const result = await markSalaryPaid(payTarget.id, { locale, payment_method_id: paymentMethodId })

    if (result.success) {
      toast.success(result.message)
      setPayTarget(null)
      await refresh()
    } else toast.error(result.error || dictionary.messages.operationFailed)
    setBusyId(null)
  }

  const remove = async () => {
    if (!deleteTarget) return
    setBusyId(deleteTarget.id)
    const result = await deleteFinanceSalary(deleteTarget.id, { locale })

    if (result.success) {
      toast.success(result.message)
      setDeleteTarget(null)
      if (detailId === deleteTarget.id) setDetailId(null)
      await refresh()
    } else toast.error(result.error || dictionary.messages.operationFailed)
    setBusyId(null)
  }

  const reverse = async () => {
    if (!reverseTarget || !reverseReason.trim()) return
    setBusyId(reverseTarget.id)
    const result = await reverseSalaryPayment(reverseTarget.id, { locale, reason: reverseReason })

    if (result.success) {
      toast.success(result.message)
      setReverseTarget(null)
      setReverseReason('')
      await refresh()
    } else toast.error(result.error || dictionary.messages.operationFailed)
    setBusyId(null)
  }

  const rollback = async () => {
    if (!rollbackTarget) return { success: false, error: dictionary.messages.operationFailed }

    setBusyId(rollbackTarget.id)
    const result = await rollbackFinalizedSalary(rollbackTarget.id, { locale })

    if (result.success) {
      toast.success(result.message)
      setRollbackTarget(null)
      await refresh()
    } else toast.error(result.error || dictionary.messages.operationFailed)

    setBusyId(null)

    return result
  }

  const openManualSalary = () => {
    if (hasRecentManualSalaryConfirmation()) setManualSalaryOpen(true)
    else setManualSalaryConfirmationOpen(true)
  }

  const confirmManualSalary = () => {
    try {
      window.localStorage.setItem(
        MANUAL_SALARY_CONFIRMATION_KEY,
        JSON.stringify({ date: currentKabulDate(), timestamp: Date.now() })
      )
    } catch {
      // The dialog can still proceed when browser storage is unavailable.
    }

    setManualSalaryConfirmationOpen(false)
    setManualSalaryOpen(true)

    return { success: true }
  }

  const payAll = async () => {
    setBulkPaying(true)
    setBulkPayError('')

    try {
      const result = await markAllSalariesPaid(month, { locale, payment_method_id: paymentMethodId })

      if (!result.success) {
        setBulkPayError(result.error || dictionary.messages.operationFailed)

        return result
      }

      toast.success(result.message)
      setBulkPayOpen(false)
      await refresh()

      return result
    } catch {
      setBulkPayError(dictionary.messages.operationFailed)

      return { success: false, error: dictionary.messages.operationFailed }
    } finally {
      setBulkPaying(false)
    }
  }

  const selectMonth = value => {
    if (!value) return

    setMonth(value)
    setPage(0)
  }

  const isEarlyPayment = Boolean(
    payTarget &&
      payTarget.payroll_source !== 'MANUAL' &&
      data.payoutContext.isEarlyExecution &&
      payTarget.timesheet_month === month
  )

  const automaticPayrollGenerated = data.hasAutomaticPayroll
  const ongoingMonth = data.payoutContext.currentDate?.slice(0, 7) || currentMonth()
  const futurePeriod = month > ongoingMonth
  const currentPeriod = month === ongoingMonth
  const canGenerateAutomatic = canGenerate && !automaticPayrollGenerated

  const canFinalizeDrafts =
    canFinalize &&
    data.hasDraftPayroll &&
    !futurePeriod &&
    (!currentPeriod || (data.hasManualDraftPayroll && !data.hasAutomaticPayroll))

  const canMarkAllPaid = canPay && data.allSalariesFinalized && (!currentPeriod || data.allManualPayroll)

  const localeTag = LOCALE_TAGS[locale] || LOCALE_TAGS.en

  const formatMonth = value =>
    new Intl.DateTimeFormat(localeTag, { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(
      new Date(`${value}-01T00:00:00.000Z`)
    )

  const selectedMonthLabel = formatMonth(month)

  const forecastDictionary = dictionary.forecast || {
    title: 'Forecast',
    description: 'Estimated payroll for the current month. It does not change payroll or attendance.',
    accrued: 'Accrued',
    estimated: 'Estimated',
    staff: 'Staff',
    updated: 'Updated {date}',
    empty: 'No eligible staff found.',
    close: 'Close'
  }

  const payDescriptionParts = dictionary.pay.description.split('{name}')
  const hasPayNameToken = payDescriptionParts.length > 1

  const payrollMonthLabel = payTarget
    ? new Intl.DateTimeFormat(localeTag, { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(
        new Date(`${payTarget.timesheet_month}-01T00:00:00.000Z`)
      )
    : ''

  const currentDateLabel = data.payoutContext.currentDate
    ? new Intl.DateTimeFormat(localeTag, { dateStyle: 'long', timeZone: 'UTC' }).format(
        new Date(`${data.payoutContext.currentDate}T00:00:00.000Z`)
      )
    : ''

  return (
    <div className='flex flex-col gap-4'>
      <FinanceSalaryStatsCards
        summary={data.summary}
        locale={locale}
        currency={data.baseCurrency}
        dictionary={dictionary}
      />
      <Card className='overflow-hidden rounded-2xl border border-divider/80 shadow-sm'>
        {data.needsRecalculation && (
          <Alert severity='warning' icon={<i className='tabler-refresh-alert' />}>
            {dictionary.messages.recalculationRequired}
          </Alert>
        )}
        <CardContent className='flex flex-wrap items-center justify-between gap-4'>
          <div className='flex is-full flex-wrap items-end gap-3 lg:is-auto'>
            <CustomTextField
              label={dictionary.filters.search}
              placeholder={dictionary.filters.searchPlaceholder}
              value={searchInput}
              onChange={event => setSearchInput(event.target.value)}
              className='is-full md:is-[250px]'
              slotProps={{ input: { startAdornment: <i className='tabler-search' /> } }}
            />
            <CustomDatePicker
              mode='month'
              label={dictionary.filters.month}
              value={month}
              onChange={selectMonth}
              locale={locale}
              helperText={
                month === ongoingMonth
                  ? dictionary.filters.currentPeriod
                  : month > ongoingMonth
                    ? dictionary.filters.futurePeriod
                    : undefined
              }
              className='is-full md:is-[210px]'
            />
          </div>
          <div className='flex is-full flex-col gap-2 sm:is-auto sm:flex-row sm:flex-wrap sm:gap-3 sm:justify-end'>
            <TableFiltersPopover
              activeCount={Number(Boolean(searchInput.trim())) + Number(Boolean(status))}
              locale={locale}
            >
              <CustomTextField
                select
                label={dictionary.filters.status}
                value={status}
                onChange={event => {
                  setStatus(event.target.value)
                  setPage(0)
                }}
                className='is-full'
              >
                <MenuItem value=''>{dictionary.filters.allStatuses}</MenuItem>
                <MenuItem value='DRAFT'>{dictionary.status.DRAFT}</MenuItem>
                <MenuItem value='FINALIZED'>{dictionary.status.FINALIZED}</MenuItem>
                <MenuItem value='PAID'>{dictionary.status.PAID}</MenuItem>
                <MenuItem value='REVERSED'>{dictionary.status.REVERSED}</MenuItem>
              </CustomTextField>
              {status && (
                <Button
                  variant='tonal'
                  color='secondary'
                  onClick={() => {
                    setSearchInput('')
                    setSearch('')
                    setStatus('')
                    setPage(0)
                  }}
                >
                  {dictionary.filters.clear}
                </Button>
              )}
            </TableFiltersPopover>
            {month === ongoingMonth && canForecast ? (
              <Button
                data-tour='primary-action-btn'
                variant='outlined'
                startIcon={<i className='tabler-chart-bar' />}
                disabled={forecastLoading}
                onClick={openForecast}
                className='w-full whitespace-nowrap sm:w-auto'
              >
                {dictionary.actions.forecast || 'Forecast'}
              </Button>
            ) : null}
            {canCreate && (
              <Button
                variant='outlined'
                startIcon={<i className='tabler-cash-register' />}
                disabled={futurePeriod}
                onClick={openManualSalary}
                className='w-full whitespace-nowrap sm:w-auto'
              >
                {dictionary.actions.createManual}
              </Button>
            )}
            {canGenerateAutomatic && !currentPeriod && (
              <Button
                data-tour='primary-action-btn'
                variant='contained'
                startIcon={<i className='tabler-calendar-dollar' />}
                disabled={generating || !month || currentPeriod || futurePeriod || data.isPayrollFinalized}
                onClick={generate}
                className='w-full whitespace-nowrap sm:w-auto'
              >
                <LoadingButtonContent loading={generating} loadingLabel={dictionary.actions.generating}>
                  {currentPeriod || futurePeriod
                    ? dictionary.actions.currentPeriod
                    : dictionary.actions.generate.replace('{month}', selectedMonthLabel)}
                </LoadingButtonContent>
              </Button>
            )}
            {canFinalizeDrafts && (
              <Button
                data-tour='primary-action-btn'
                variant='contained'
                color='warning'
                startIcon={<i className='tabler-lock' />}
                disabled={generating || !month || futurePeriod || data.needsRecalculation}
                onClick={() => setFinalizeConfirmationOpen(true)}
                className='w-full whitespace-nowrap sm:w-auto'
              >
                <LoadingButtonContent loading={generating} loadingLabel={dictionary.actions.generating}>
                  {futurePeriod
                    ? dictionary.actions.currentPeriod
                    : dictionary.actions.finalize.replace('{month}', selectedMonthLabel)}
                </LoadingButtonContent>
              </Button>
            )}
            {canMarkAllPaid && (
              <Button
                data-tour='primary-action-btn'
                variant='contained'
                color='success'
                startIcon={<i className='tabler-cash-check' />}
                disabled={bulkPaying}
                onClick={() => {
                  setBulkPayError('')
                  setBulkPayOpen(true)
                }}
                className='w-full whitespace-nowrap sm:w-auto'
              >
                {dictionary.actions.markAllPaid}
              </Button>
            )}
          </div>
        </CardContent>
        <FinanceSalaryTable
          data={data}
          loading={loading}
          busyId={busyId}
          page={page}
          rowsPerPage={rowsPerPage}
          locale={locale}
          dictionary={dictionary}
          canDelete={canDelete}
          canUpdate={canUpdate}
          canRollback={canFinalize}
          canPay={canPay}
          canReverse={canReverse}
          canPrint={canPrint}
          activeMonth={ongoingMonth}
          onPageChange={(_, value) => setPage(value)}
          onRowsPerPageChange={event => {
            setRowsPerPage(Number(event.target.value))
            setPage(0)
          }}
          onView={salary => setDetailId(salary.id)}
          onPrint={salary => setPrintId(salary.id)}
          onEdit={setEditing}
          onEditManual={setManualEditing}
          onRollback={setRollbackTarget}
          onPay={setPayTarget}
          onReverse={salary => {
            setReverseReason('')
            setReverseTarget(salary)
          }}
          onDelete={setDeleteTarget}
        />
      </Card>

      <FinanceSalaryAdjustmentDrawer
        open={Boolean(editing)}
        salary={editing}
        baseCurrency={data.baseCurrency}
        locale={locale}
        dictionary={dictionary}
        onClose={() => setEditing(null)}
        onSaved={refresh}
      />
      <ManualSalaryDrawer
        open={manualSalaryOpen || Boolean(manualEditing)}
        month={manualEditing?.timesheet_month || month}
        staff={options.staff}
        manualStaffIds={options.manualStaffIds}
        exchangeRate={options.exchangeRate}
        locale={locale}
        dictionary={dictionary}
        salary={manualEditing}
        onClose={() => {
          setManualSalaryOpen(false)
          setManualEditing(null)
        }}
        onSaved={refresh}
      />
      <ConfirmationDeleteModal
        open={manualSalaryConfirmationOpen}
        title={dictionary.manual.confirmationTitle}
        description={dictionary.manual.confirmationDescription}
        confirmText={dictionary.manual.proceed}
        cancelText={dictionary.actions.cancel}
        color='warning'
        onConfirm={confirmManualSalary}
        onClose={() => setManualSalaryConfirmationOpen(false)}
      />
      <ConfirmationDeleteModal
        open={finalizeConfirmationOpen}
        title={dictionary.finalizeConfirmation.title}
        description={dictionary.finalizeConfirmation.description.replace('{month}', selectedMonthLabel)}
        confirmText={dictionary.actions.finalize}
        cancelText={dictionary.actions.cancel}
        color='warning'
        onConfirm={finalize}
        onClose={() => setFinalizeConfirmationOpen(false)}
      />
      <FinanceSalaryDetailModal
        open={Boolean(detailId)}
        salaryId={detailId}
        locale={locale}
        dictionary={dictionary}
        refreshKey={detailRefresh}
        onClose={() => setDetailId(null)}
      />
      <FinanceSalaryForecastDialog
        open={forecastOpen}
        loading={forecastLoading}
        forecast={forecast}
        locale={locale}
        dictionary={forecastDictionary}
        onClose={() => setForecastOpen(false)}
      />
      <FinanceSalaryPayslipModal
        open={Boolean(printId)}
        salaryId={printId}
        locale={locale}
        dictionary={dictionary}
        refreshKey={detailRefresh}
        onClose={() => setPrintId(null)}
      />
      <Dialog
        open={Boolean(payTarget)}
        onClose={busyId ? undefined : () => setPayTarget(null)}
        fullWidth
        maxWidth={isEarlyPayment ? 'sm' : 'xs'}
        aria-labelledby='confirm-salary-payment-title'
        PaperProps={{ className: 'confirmation-dialog' }}
      >
        <DialogContent className='flex flex-col items-center px-5 pb-6 pt-7 text-center sm:px-8 sm:pb-8'>
          <div className='mb-4 flex size-14 items-center justify-center rounded-full bg-successLighter text-success'>
            <i className='tabler-circle-check text-3xl' />
          </div>
          <Typography id='confirm-salary-payment-title' variant='h5' className='font-semibold'>
            {isEarlyPayment ? dictionary.pay.earlyTitle : dictionary.pay.title}
          </Typography>
          <Typography color='text.secondary' className='mt-2 max-is-[420px] leading-relaxed'>
            {isEarlyPayment ? (
              dictionary.pay.earlyDescription.replace('{month}', payrollMonthLabel).replace('{date}', currentDateLabel)
            ) : (
              <>
                {payDescriptionParts[0]}
                {hasPayNameToken && (
                  <Typography component='span' className='font-semibold' color='text.primary'>
                    {payTarget?.staff?.full_name}
                  </Typography>
                )}
                {payDescriptionParts.slice(1).join('{name}')}
              </>
            )}
          </Typography>
          {payTarget && !isEarlyPayment && !hasPayNameToken && (
            <div className='mt-4 w-full rounded border border-success/20 bg-successLighter px-4 py-3'>
              <Typography className='break-words font-semibold' color='text.primary'>
                {payTarget.staff?.full_name}
              </Typography>
            </div>
          )}
          {isEarlyPayment && (
            <div className='mt-4 w-full rounded border border-warning/30 bg-warningLight p-4 text-start'>
              <div className='grid gap-3 sm:grid-cols-3'>
                <div>
                  <Typography variant='caption' color='text.secondary'>
                    {dictionary.pay.netPayout}
                  </Typography>
                  <Typography className='font-semibold'>
                    {payTarget ? (
                      <DualCurrencyAmount
                        amount={payTarget.payable_amount}
                        amountBase={payTarget.amount_base}
                        currency={payTarget.currency}
                        exchangeRate={payTarget.exchange_rate}
                        locale={locale}
                      />
                    ) : (
                      ''
                    )}
                  </Typography>
                </div>
                <div>
                  <Typography variant='caption' color='text.secondary'>
                    {dictionary.pay.targetLedger}
                  </Typography>
                  <Typography className='font-semibold'>
                    {data.payoutContext.targetLedgerAccount === 'Payroll Expenses'
                      ? dictionary.pay.payrollExpensesLedger
                      : data.payoutContext.targetLedgerAccount}
                  </Typography>
                </div>
                <div>
                  <Typography variant='caption' color='text.secondary'>
                    {dictionary.pay.workingDaysToDate}
                  </Typography>
                  <Typography className='font-semibold'>{data.payoutContext.workingDaysToDate}</Typography>
                </div>
              </div>
            </div>
          )}
          <CustomTextField
            select
            required
            fullWidth
            className='mt-4 text-start'
            label={dictionary.fields.paymentMethod}
            value={paymentMethodId}
            onChange={event => setPaymentMethodId(event.target.value)}
          >
            {options.paymentMethods.map(method => (
              <MenuItem key={method.id} value={method.id}>
                {method.label}
              </MenuItem>
            ))}
          </CustomTextField>
          <div className='mt-6 grid w-full grid-cols-2 gap-3'>
            <Button variant='tonal' color='secondary' disabled={Boolean(busyId)} onClick={() => setPayTarget(null)}>
              {dictionary.actions.cancel}
            </Button>
            <Button
              variant='contained'
              color='success'
              disabled={Boolean(busyId) || !paymentMethodId}
              onClick={pay}
              autoFocus
            >
              <LoadingButtonContent loading={Boolean(busyId)} loadingLabel={dictionary.actions.saving}>
                {isEarlyPayment ? dictionary.pay.confirmEarly : dictionary.pay.confirm}
              </LoadingButtonContent>
            </Button>
          </div>
        </DialogContent>
      </Dialog>
      <Dialog
        open={Boolean(reverseTarget)}
        onClose={busyId ? undefined : () => setReverseTarget(null)}
        fullWidth
        maxWidth='xs'
      >
        <DialogContent className='flex flex-col gap-4 p-6'>
          <Typography variant='h6'>Reverse Paid Salary</Typography>
          <Typography color='text.secondary'>{reverseTarget?.staff?.full_name}</Typography>
          <CustomTextField
            required
            multiline
            minRows={3}
            label='Reason'
            value={reverseReason}
            onChange={event => setReverseReason(event.target.value)}
          />
          <div className='grid grid-cols-2 gap-3'>
            <Button variant='tonal' color='secondary' onClick={() => setReverseTarget(null)}>
              Cancel
            </Button>
            <Button
              variant='contained'
              color='error'
              disabled={!reverseReason.trim() || Boolean(busyId)}
              onClick={reverse}
            >
              Reverse
            </Button>
          </div>
        </DialogContent>
      </Dialog>
      <ConfirmationDeleteModal
        open={Boolean(rollbackTarget)}
        title={dictionary.rollback.title}
        description={dictionary.rollback.description}
        itemName={rollbackTarget?.staff?.full_name}
        confirmText={dictionary.actions.rollback}
        cancelText={dictionary.actions.cancel}
        color='warning'
        loading={Boolean(busyId)}
        onConfirm={rollback}
        onClose={() => setRollbackTarget(null)}
      />
      <ConfirmationDeleteModal
        open={bulkPayOpen}
        title={dictionary.pay.bulkTitle}
        description={dictionary.pay.bulkDescription
          .replace('{count}', String(data.payoutCount))
          .replace('{eligible}', String(data.payableCount))
          .replace('{skipped}', String(data.blockedPaymentCount))
          .replace('{month}', selectedMonthLabel)}
        confirmText={dictionary.pay.bulkConfirm}
        cancelText={dictionary.actions.cancel}
        color='success'
        loading={bulkPaying}
        error={bulkPayError}
        onConfirm={payAll}
        onClose={() => {
          setBulkPayError('')
          setBulkPayOpen(false)
        }}
      />
      <ConfirmationDeleteModal
        open={Boolean(deleteTarget)}
        title={dictionary.delete.title}
        description={dictionary.delete.description}
        itemName={deleteTarget?.staff?.full_name}
        confirmText={dictionary.actions.delete}
        cancelText={dictionary.actions.cancel}
        loading={Boolean(busyId)}
        onConfirm={remove}
        onClose={() => setDeleteTarget(null)}
      />
    </div>
  )
}

export default FinanceSalaryView
