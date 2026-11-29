'use client'

import { useCallback, useEffect, useState } from 'react'

import Button from '@mui/material/Button'
import Card from '@mui/material/Card'
import CardContent from '@mui/material/CardContent'
import Dialog from '@mui/material/Dialog'
import DialogActions from '@mui/material/DialogActions'
import DialogContent from '@mui/material/DialogContent'
import DialogTitle from '@mui/material/DialogTitle'
import MenuItem from '@mui/material/MenuItem'
import Tab from '@mui/material/Tab'
import Tabs from '@mui/material/Tabs'
import Typography from '@mui/material/Typography'
import { toast } from 'sonner'

import CustomTextField from '@core/components/mui/TextField'
import LoadingButtonContent from '@/components/LoadingButtonContent'
import ConfirmationDeleteModal from '@/components/dialogs/ConfirmationDeleteModal'
import CustomDatePicker from '@/components/inputs/CustomDatePicker'
import TableFiltersPopover from '@/components/table/TableFiltersPopover'

import FinanceLoanDetailModal from './FinanceLoanDetailModal'
import FinanceLoanFormDrawer from './FinanceLoanFormDrawer'
import FinanceLoanPrintVoucherModal from './FinanceLoanPrintVoucherModal'
import FinanceLoanRepaymentDialog from './FinanceLoanRepaymentDialog'
import FinanceLoanRepaymentReversalDialog from './FinanceLoanRepaymentReversalDialog'
import FinanceLoanStatsCards from './FinanceLoanStatsCards'
import FinanceLoanTable from './FinanceLoanTable'
import { toDateInputValue } from '@/utils/contractDuration'

const EMPTY_DATA = {
  loans: [],
  totalCount: 0,
  summary: {
    staffReceivables: 0,
    payrollRecovery: 0,
    activeStaffBorrowers: 0,
    staffRecoveredThisMonth: 0,
    corporatePrincipalOutstanding: 0,
    corporateFutureInterest: 0,
    monthlyDebtObligation: 0,
    corporatePaidThisMonth: 0
  },
  options: { statuses: [], paymentMethods: [], staff: [], baseCurrency: 'AFN', exchangeRate: '65.0000' }
}

const statusLabel = (dictionary, status) => dictionary.statuses?.[status?.value] || status?.label || ''

const FinanceLoansView = ({
  locale,
  dictionary,
  canCreate,
  canUpdate,
  canChangeStatus,
  canApproveAndDisburse,
  canRepay,
  canDelete,
  canPrint,
  setup
}) => {
  const [searchInput, setSearchInput] = useState('')
  const [search, setSearch] = useState('')
  const [statusId, setStatusId] = useState('')
  const [loanType, setLoanType] = useState('STAFF')
  const [page, setPage] = useState(0)
  const [rowsPerPage, setRowsPerPage] = useState(10)
  const [data, setData] = useState(EMPTY_DATA)
  const [loading, setLoading] = useState(true)
  const [formOpen, setFormOpen] = useState(false)
  const [editTarget, setEditTarget] = useState(null)
  const [repayTarget, setRepayTarget] = useState(null)
  const [detailTarget, setDetailTarget] = useState(null)
  const [printTarget, setPrintTarget] = useState(null)
  const [statusUpdating, setStatusUpdating] = useState(null)
  const [approvalTarget, setApprovalTarget] = useState(null)
  const [payoutMethodId, setPayoutMethodId] = useState('')
  const [cancellationTarget, setCancellationTarget] = useState(null)
  const [cancellationReason, setCancellationReason] = useState('')
  const [cancellationDate, setCancellationDate] = useState('')
  const [reversalTarget, setReversalTarget] = useState(null)
  const [deleteTarget, setDeleteTarget] = useState(null)

  useEffect(() => {
    const timeout = setTimeout(() => {
      setSearch(searchInput.trim())
      setPage(0)
    }, 350)

    return () => clearTimeout(timeout)
  }, [searchInput])

  const loadData = useCallback(async () => {
    setLoading(true)
    const params = new URLSearchParams({ locale, page: String(page + 1), limit: String(rowsPerPage) })

    if (search) params.set('search', search)
    if (statusId) params.set('status_id', statusId)
    params.set('loan_type', loanType)
    const response = await fetch(`/api/finance/loans?${params}`, { cache: 'no-store' })
    const result = await response.json()

    if (response.ok && result.success) setData(result.data)
    else toast.error(result.error || dictionary.messages.loadFailed)
    setLoading(false)
  }, [dictionary.messages.loadFailed, loanType, locale, page, rowsPerPage, search, statusId])

  useEffect(() => {
    loadData()
  }, [loadData])

  const changeStatus = async (loan, nextStatus, extraPayload = {}) => {
    setStatusUpdating(loan.id)

    try {
      const response = await fetch(`/api/finance/loans/${loan.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: nextStatus, locale, ...extraPayload })
      })

      const result = await response.json()

      if (!response.ok || !result.success) {
        toast.error(result.error || dictionary.messages.operationFailed)

        return false
      }

      setData(current => ({
        ...current,
        loans: current.loans.map(item => (item.id === loan.id ? result.data : item))
      }))
      toast.success(result.message)
      await loadData()

      return true
    } catch {
      toast.error(dictionary.messages.operationFailed)

      return false
    } finally {
      setStatusUpdating(null)
    }
  }

  const openDisbursement = loan => {
    const defaultMethod =
      data.options.paymentMethods.find(method => method.is_default) || data.options.paymentMethods[0]

    setApprovalTarget(loan)
    setPayoutMethodId(defaultMethod?.id || '')
  }

  const approveAndDisburse = async () => {
    if (!approvalTarget || (approvalTarget.loan_type === 'STAFF' && !payoutMethodId)) return

    const saved = await changeStatus(approvalTarget, 'ACTIVE', {
      payout_payment_method_id: payoutMethodId
    })

    if (saved) setApprovalTarget(null)
  }

  const permanentlyDeleteLoan = async () => {
    if (!deleteTarget) return false

    try {
      const response = await fetch(`/api/finance/loans/${deleteTarget.id}?locale=${locale}`, { method: 'DELETE' })
      const result = await response.json()

      if (!response.ok || !result.success) return { success: false, error: result.error || dictionary.messages.operationFailed }

      setDeleteTarget(null)
      setDetailTarget(current => (current?.id === deleteTarget.id ? null : current))
      toast.success(result.message || dictionary.messages.deleted)
      await loadData()

      return true
    } catch {
      return { success: false, error: dictionary.messages.operationFailed }
    }
  }

  const openCancellation = loan => {
    setCancellationTarget(loan)
    setCancellationReason('')
    setCancellationDate(loan.status?.value === 'ACTIVE' ? toDateInputValue(new Date()) : '')
  }

  const cancelLoan = async () => {
    if (
      !cancellationTarget ||
      !cancellationReason.trim() ||
      (cancellationTarget.status?.value === 'ACTIVE' && !cancellationDate)
    )
      return

    const saved = await changeStatus(cancellationTarget, 'CANCELLED', {
      reason: cancellationReason.trim(),
      ...(cancellationDate ? { effective_date: cancellationDate } : {})
    })

    if (saved) setCancellationTarget(null)
  }

  const activeFilters = [searchInput.trim(), statusId].filter(Boolean).length

  return (
    <div className='flex flex-col gap-4'>
      <FinanceLoanStatsCards
        summary={data.summary}
        loanType={loanType}
        locale={locale}
        loading={loading}
        dictionary={dictionary}
      />
      <Card className='overflow-hidden rounded-2xl border border-divider/80 shadow-sm'>
        <Tabs
          value={loanType}
          onChange={(_, value) => {
            setLoading(true)
            setLoanType(value)
            setPage(0)
          }}
          variant='scrollable'
          className='border-be border-divider px-4'
        >
          <Tab value='STAFF' icon={<i className='tabler-users' />} iconPosition='start' label={dictionary.tabs.staff} />
          <Tab
            value='CORPORATE'
            icon={<i className='tabler-building-bank' />}
            iconPosition='start'
            label={dictionary.tabs.corporate}
          />
        </Tabs>
        <CardContent className='flex flex-wrap items-center justify-between gap-4'>
          <CustomTextField
            label={dictionary.filters.search}
            placeholder={
              loanType === 'CORPORATE'
                ? dictionary.filters.searchCorporatePlaceholder
                : dictionary.filters.searchPlaceholder
            }
            value={searchInput}
            onChange={event => setSearchInput(event.target.value)}
            className='is-full sm:is-[380px]'
            slotProps={{ input: { startAdornment: <i className='tabler-search' /> } }}
          />
          <div className='grid is-full grid-cols-2 gap-2 sm:flex sm:is-auto sm:flex-wrap sm:gap-3 sm:justify-end'>
            <TableFiltersPopover activeCount={activeFilters} locale={locale}>
              <CustomTextField
                select
                label={dictionary.filters.status}
                value={statusId}
                onChange={event => {
                  setStatusId(event.target.value)
                  setPage(0)
                }}
              >
                <MenuItem value=''>{dictionary.filters.allStatuses}</MenuItem>
                {data.options.statuses.map(status => (
                  <MenuItem key={status.id} value={status.id}>
                    {statusLabel(dictionary, status)}
                  </MenuItem>
                ))}
              </CustomTextField>
              {activeFilters > 0 && (
                <Button
                  variant='tonal'
                  color='secondary'
                  onClick={() => {
                    setSearchInput('')
                    setSearch('')
                    setStatusId('')
                    setPage(0)
                  }}
                >
                  {dictionary.filters.clear}
                </Button>
              )}
            </TableFiltersPopover>
            {canCreate && (
              <Button
                data-tour='primary-action-btn'
                variant='contained'
                startIcon={<i className='tabler-plus' />}
                onClick={() => {
                  setPage(0)
                  setEditTarget(null)
                  setFormOpen(true)
                }}
              >
                {loanType === 'STAFF' ? dictionary.actions.createStaff : dictionary.actions.createCorporate}
              </Button>
            )}
          </div>
        </CardContent>
        <FinanceLoanTable
          data={data}
          loanType={loanType}
          loading={loading}
          page={page}
          rowsPerPage={rowsPerPage}
          locale={locale}
          dictionary={dictionary}
          canChangeStatus={canChangeStatus}
          canApproveAndDisburse={canApproveAndDisburse}
          canUpdate={canUpdate}
          canRepay={canRepay}
          canDelete={canDelete}
          canPrint={canPrint}
          statusUpdating={statusUpdating}
          onPageChange={(_, value) => setPage(value)}
          onRowsPerPageChange={event => {
            setRowsPerPage(Number(event.target.value))
            setPage(0)
          }}
          onView={setDetailTarget}
          onPrint={setPrintTarget}
          onRepay={setRepayTarget}
          onReverseRepayment={(loan, repayment) => setReversalTarget({ loan, repayment })}
          onEdit={loan => {
            setEditTarget(loan)
            setFormOpen(true)
          }}
          onDelete={setDeleteTarget}
          onCancel={openCancellation}
          onStatusChange={changeStatus}
          onApproveAndDisburse={openDisbursement}
        />
      </Card>
      <FinanceLoanFormDrawer
        open={formOpen}
        initialLoanType={loanType}
        initialLoan={editTarget}
        options={data.options}
        locale={locale}
        dictionary={dictionary}
        onClose={() => {
          setFormOpen(false)
          setEditTarget(null)
        }}
        onSaved={async () => {
          setEditTarget(null)
          await loadData()
        }}
      />
      <FinanceLoanRepaymentDialog
        open={Boolean(repayTarget)}
        loan={repayTarget}
        paymentMethods={data.options.paymentMethods}
        locale={locale}
        dictionary={dictionary}
        onClose={() => setRepayTarget(null)}
        onSaved={loadData}
      />
      <FinanceLoanRepaymentReversalDialog
        open={Boolean(reversalTarget)}
        loan={reversalTarget?.loan}
        repayment={reversalTarget?.repayment}
        locale={locale}
        dictionary={dictionary}
        onClose={() => setReversalTarget(null)}
        onSaved={loadData}
      />
      <FinanceLoanDetailModal
        open={Boolean(detailTarget)}
        loan={detailTarget}
        locale={locale}
        dictionary={dictionary}
        onClose={() => setDetailTarget(null)}
      />
      <FinanceLoanPrintVoucherModal
        open={Boolean(printTarget)}
        loan={printTarget}
        setup={setup}
        locale={locale}
        dictionary={dictionary}
        onClose={() => setPrintTarget(null)}
      />
      <ConfirmationDeleteModal
        open={Boolean(deleteTarget)}
        title={dictionary.deletion.title}
        description={dictionary.deletion.description}
        itemName={deleteTarget?.loan_number}
        confirmText={dictionary.deletion.confirm}
        cancelText={dictionary.actions.cancel}
        locale={locale}
        color='error'
        onClose={() => setDeleteTarget(null)}
        onConfirm={permanentlyDeleteLoan}
      />
      <Dialog
        open={Boolean(approvalTarget)}
        onClose={statusUpdating ? undefined : () => setApprovalTarget(null)}
        fullWidth
        maxWidth='xs'
        PaperProps={{ className: 'form-dialog-paper !w-[calc(100%-32px)] !max-w-[444px]' }}
      >
        <DialogTitle>{dictionary.actions.disburse}</DialogTitle>
        <DialogContent dividers className='form-dialog-grid grid grid-cols-12 gap-4 text-start'>
          {approvalTarget?.loan_type === 'STAFF' && (
            <CustomTextField
              fullWidth
              select
              label={dictionary.approval.payoutAccount}
              value={payoutMethodId}
              onChange={event => setPayoutMethodId(event.target.value)}
              className='form-field-full'
            >
              {data.options.paymentMethods.map(method => (
                <MenuItem key={method.id} value={method.id}>
                  {method.value === 'CASH' ? dictionary.approval.cashWallet : dictionary.approval.bankAccount}
                </MenuItem>
              ))}
            </CustomTextField>
          )}
        </DialogContent>
        <DialogActions className='p-6'>
          <Button
            variant='tonal'
            color='secondary'
            disabled={Boolean(statusUpdating)}
            onClick={() => setApprovalTarget(null)}
          >
            {dictionary.actions.cancel}
          </Button>
          <Button
            variant='contained'
            color='success'
            disabled={Boolean(statusUpdating) || (approvalTarget?.loan_type === 'STAFF' && !payoutMethodId)}
            onClick={approveAndDisburse}
          >
            <LoadingButtonContent loading={Boolean(statusUpdating)} loadingLabel={dictionary.approval.loading}>
              {dictionary.actions.disburse}
            </LoadingButtonContent>
          </Button>
        </DialogActions>
      </Dialog>
      <Dialog
        open={Boolean(cancellationTarget)}
        onClose={statusUpdating ? undefined : () => setCancellationTarget(null)}
        fullWidth
        maxWidth='xs'
        PaperProps={{ className: 'confirmation-dialog' }}
      >
        <DialogContent className='flex flex-col items-center px-5 pb-6 pt-7 text-center sm:px-8 sm:pb-8'>
          <div className='mb-4 flex size-14 items-center justify-center rounded-full bg-errorLighter text-error'>
            <i className='tabler-ban text-3xl' />
          </div>
          <Typography variant='h5' className='font-semibold'>
            {dictionary.cancellation.title}
          </Typography>
          {cancellationTarget?.loan_number && (
            <div className='mt-4 w-full rounded border border-error/20 bg-errorLighter px-4 py-3'>
              <Typography className='break-words font-semibold' color='text.primary'>
                {cancellationTarget.loan_number}
              </Typography>
            </div>
          )}
          {cancellationTarget?.status?.value === 'ACTIVE' && (
            <CustomDatePicker
              required
              fullWidth
              className='mt-4 text-start'
              label={dictionary.fields.cancellationEffectiveDate}
              value={cancellationDate}
              onChange={setCancellationDate}
              minDate={toDateInputValue(cancellationTarget?.issue_date)}
              maxDate={toDateInputValue(new Date())}
              locale={locale}
            />
          )}
          <CustomTextField
            required
            fullWidth
            multiline
            minRows={3}
            className='mt-4 text-start'
            label={dictionary.fields.cancellationReason}
            value={cancellationReason}
            onChange={event => setCancellationReason(event.target.value)}
            inputProps={{ maxLength: 2000 }}
          />
          <div className='mt-6 grid w-full grid-cols-2 gap-3'>
            <Button
              variant='tonal'
              color='secondary'
              disabled={Boolean(statusUpdating)}
              onClick={() => setCancellationTarget(null)}
            >
              {dictionary.actions.cancel}
            </Button>
            <Button
              variant='contained'
              color='error'
              disabled={
                Boolean(statusUpdating) ||
                !cancellationReason.trim() ||
                (cancellationTarget?.status?.value === 'ACTIVE' && !cancellationDate)
              }
              onClick={cancelLoan}
            >
              <LoadingButtonContent loading={Boolean(statusUpdating)} loadingLabel={dictionary.cancellation.loading}>
                {dictionary.cancellation.confirm}
              </LoadingButtonContent>
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}

export default FinanceLoansView
