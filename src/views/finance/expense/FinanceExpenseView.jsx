'use client'

import { useCallback, useEffect, useRef, useState } from 'react'

import Autocomplete from '@mui/material/Autocomplete'
import Button from '@mui/material/Button'
import Card from '@mui/material/Card'
import CardContent from '@mui/material/CardContent'
import Dialog from '@mui/material/Dialog'
import DialogActions from '@mui/material/DialogActions'
import DialogContent from '@mui/material/DialogContent'
import DialogTitle from '@mui/material/DialogTitle'
import MenuItem from '@mui/material/MenuItem'
import Menu from '@mui/material/Menu'
import Tab from '@mui/material/Tab'
import Tabs from '@mui/material/Tabs'
import { toast } from 'sonner'

import CustomTextField from '@core/components/mui/TextField'
import {
  approveFinanceExpense,
  deleteFinanceExpense,
  getFinanceExpenseFormOptions,
  getFinanceExpenses,
  markFinanceExpensePaid,
  rejectFinanceExpense
} from '@/actions/financeExpense'
import ConfirmationDeleteModal from '@/components/dialogs/ConfirmationDeleteModal'
import CustomDatePicker from '@/components/inputs/CustomDatePicker'
import TableFiltersPopover from '@/components/table/TableFiltersPopover'

import FinanceExpenseDetailModal from './FinanceExpenseDetailModal'
import FinanceExpenseFormDrawer from './FinanceExpenseFormDrawer'
import FinanceExpensePrintModal from './FinanceExpensePrintModal'
import FinanceExpenseRefundDialog from './FinanceExpenseRefundDialog'
import FinanceExpenseReceiptDialog from './FinanceExpenseReceiptDialog'
import FinanceExpenseStatsCards from './FinanceExpenseStatsCards'
import FinanceExpenseTable from './FinanceExpenseTable'

const EMPTY_DATA = {
  expenses: [],
  totalCount: 0,
  baseCurrency: 'AFN',
  summary: { pending: 0, approved: 0, paid: 0, reversed: 0 }
}

const EMPTY_OPTIONS = {
  expenseTypes: [],
  paymentMethods: [],
  projects: [],
  staff: [],
  baseCurrency: 'AFN',
  exchangeRate: '65.0000'
}

const FinanceExpenseView = ({
  locale,
  dictionary,
  canCreate,
  canUpdate,
  canDelete,
  canApprove,
  canReject,
  canPay,
  canReverse,
  canPrint,
  canDownloadAttachment,
  canViewAmounts,
  setup
}) => {
  const listTabs = dictionary.listTabs || { expenses: 'Expenses', refunds: 'Refunds' }
  const [searchInput, setSearchInput] = useState('')
  const [search, setSearch] = useState('')
  const [typeId, setTypeId] = useState('')
  const [projectId, setProjectId] = useState('')
  const [staffId, setStaffId] = useState('')
  const [approvalStatus, setApprovalStatus] = useState('')
  const [recordKind, setRecordKind] = useState('EXPENSES')
  const [startDate, setStartDate] = useState('')
  const [endDate, setEndDate] = useState('')
  const [page, setPage] = useState(0)
  const [rowsPerPage, setRowsPerPage] = useState(10)
  const [data, setData] = useState(EMPTY_DATA)
  const [options, setOptions] = useState(EMPTY_OPTIONS)
  const [loading, setLoading] = useState(true)
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState(null)
  const [detailId, setDetailId] = useState(null)
  const [detailRefresh, setDetailRefresh] = useState(0)
  const [deleteTarget, setDeleteTarget] = useState(null)
  const [deleting, setDeleting] = useState(false)
  const [printTarget, setPrintTarget] = useState(null)
  const [transitionTarget, setTransitionTarget] = useState(null)
  const [transitionType, setTransitionType] = useState('')
  const [transitionValue, setTransitionValue] = useState('')
  const [transitioning, setTransitioning] = useState(false)
  const [refundTarget, setRefundTarget] = useState(null)
  const [receiptTarget, setReceiptTarget] = useState(null)
  const [selectedIds, setSelectedIds] = useState([])
  const [bulkMenuAnchor, setBulkMenuAnchor] = useState(null)
  const mountedRef = useRef(false)

  useEffect(() => {
    mountedRef.current = true

    return () => {
      mountedRef.current = false
    }
  }, [])

  useEffect(() => {
    const timeout = setTimeout(() => {
      setSearch(searchInput.trim())
      setPage(0)
    }, 350)

    return () => clearTimeout(timeout)
  }, [searchInput])

  const loadData = useCallback(async () => {
    setLoading(true)

    try {
      // Server actions are POST requests. Do not leave the table indefinitely
      // loading when the browser loses its connection before one can complete.
      if (!navigator.onLine) throw new Error('OFFLINE')

      const result = await getFinanceExpenses({
        page: page + 1,
        limit: rowsPerPage,
        search,
        typeId,
        projectId,
        staffId,
        approvalStatus,
        recordKind,
        startDate,
        endDate,
        locale
      })

      if (!mountedRef.current) return

      if (result.success) setData(result.data)
      else toast.error(result.error || dictionary.messages.loadFailed)
    } catch {
      if (mountedRef.current) toast.error(dictionary.messages.loadFailed)
    } finally {
      if (mountedRef.current) setLoading(false)
    }
  }, [
    approvalStatus,
    dictionary.messages.loadFailed,
    endDate,
    locale,
    page,
    projectId,
    recordKind,
    rowsPerPage,
    search,
    staffId,
    startDate,
    typeId
  ])

  const loadOptions = useCallback(async () => {
    try {
      // The options action also travels over the network. It will be retried
      // by the online listener, so avoid a misleading form-specific error
      // while there is no connection at all.
      if (!navigator.onLine) return

      const [result, categoryResponse] = await Promise.all([
        getFinanceExpenseFormOptions({ locale }),
        fetch('/api/options/expense-categories', { cache: 'no-store' }).catch(() => null)
      ])

      if (!result.success) {
        if (mountedRef.current) toast.error(result.error || dictionary.messages.optionsLoadFailed)

        return
      }

      if (!categoryResponse) {
        if (mountedRef.current) setOptions(result.data)

        return
      }

      const categoryResult = await categoryResponse.json()

      if (!mountedRef.current) return

      setOptions({
        ...result.data,
        expenseTypes:
          categoryResponse.ok && categoryResult.success ? categoryResult.data.options : result.data.expenseTypes
      })
    } catch {
      if (mountedRef.current && navigator.onLine) toast.error(dictionary.messages.optionsLoadFailed)
    }
  }, [dictionary.messages.optionsLoadFailed, locale])

  useEffect(() => {
    loadData()
  }, [loadData])

  useEffect(() => {
    const retryWhenOnline = () => {
      void loadData()
      void loadOptions()
    }

    window.addEventListener('online', retryWhenOnline)

    return () => window.removeEventListener('online', retryWhenOnline)
  }, [loadData, loadOptions])

  useEffect(() => {
    loadOptions()
  }, [loadOptions])

  const refresh = async () => {
    await Promise.all([loadData(), loadOptions()])
    setDetailRefresh(value => value + 1)
  }

  const openCreate = () => {
    setPage(0)
    setEditing(null)
    setFormOpen(true)
  }

  const openEdit = expense => {
    setEditing(expense)
    setFormOpen(true)
  }

  const remove = async () => {
    if (!deleteTarget) return

    setDeleting(true)
    const result = await deleteFinanceExpense(deleteTarget.id, { locale })

    if (result.success) {
      toast.success(result.message)
      if (detailId === deleteTarget.id) setDetailId(null)
      setDeleteTarget(null)
      await refresh()
    } else toast.error(result.error || dictionary.messages.operationFailed)

    setDeleting(false)
  }

  const openTransition = (expense, type) => {
    setBulkMenuAnchor(null)
    setTransitionTarget(expense)
    setTransitionType(type)
    setTransitionValue(
      type === 'PAY'
        ? options.paymentMethods.find(item => item.is_default)?.id || options.paymentMethods[0]?.id || ''
        : ''
    )
  }

  const runTransition = async () => {
    if (!transitionTarget) return
    const targets = Array.isArray(transitionTarget) ? transitionTarget : [transitionTarget]

    const selectedPaymentMethod =
      transitionType === 'PAY' ? options.paymentMethods.find(method => method.id === transitionValue) : null

    if (transitionType === 'PAY' && !selectedPaymentMethod) {
      toast.error(dictionary.validation.invalidRelation)

      return
    }

    setTransitioning(true)

    const results = await Promise.all(
      targets.map(target =>
        transitionType === 'APPROVE'
          ? approveFinanceExpense(target.id, { locale })
          : transitionType === 'REJECT'
            ? rejectFinanceExpense(target.id, { locale, reason: transitionValue })
            : markFinanceExpensePaid(target.id, { locale, payment_method_id: selectedPaymentMethod.id })
      )
    )

    const result = results.find(item => !item.success) || results[0]

    if (result.success) {
      toast.success(result.message)
      setTransitionTarget(null)
      setSelectedIds([])
      await refresh()
    } else toast.error(result.error || dictionary.messages.operationFailed)

    setTransitioning(false)
  }

  const selectedExpenses = data.expenses.filter(expense => selectedIds.includes(expense.id))

  const selectionIsPending =
    selectedExpenses.length > 0 && selectedExpenses.every(item => item.approval_status === 'PENDING_APPROVAL')

  const selectionIsApproved =
    selectedExpenses.length > 0 && selectedExpenses.every(item => item.approval_status === 'APPROVED')

  const activeFilters = [searchInput.trim(), typeId, projectId, staffId, approvalStatus, startDate, endDate].filter(
    Boolean
  ).length

  const resetFilters = () => {
    setSearchInput('')
    setSearch('')
    setTypeId('')
    setProjectId('')
    setStaffId('')
    setApprovalStatus('')
    setStartDate('')
    setEndDate('')
    setPage(0)
  }

  return (
    <div className='flex flex-col gap-4'>
      {canViewAmounts && (
        <FinanceExpenseStatsCards
          summary={data.summary}
          locale={locale}
          currency={data.baseCurrency}
          dictionary={dictionary}
          mode={recordKind}
        />
      )}
      <Card className='overflow-hidden rounded-2xl border border-divider/80 shadow-sm'>
        <Tabs
          value={recordKind}
          variant='scrollable'
          scrollButtons='auto'
          className='border-be border-divider px-3'
          onChange={(_, value) => {
            setRecordKind(value)
            setSelectedIds([])
            setApprovalStatus('')
            setPage(0)
          }}
        >
          <Tab
            value='EXPENSES'
            icon={<i className='tabler-receipt-2' />}
            iconPosition='start'
            label={listTabs.expenses}
          />
          <Tab
            value='REFUNDS'
            icon={<i className='tabler-receipt-refund' />}
            iconPosition='start'
            label={listTabs.refunds}
          />
        </Tabs>
        <CardContent className='flex flex-wrap items-center justify-between gap-4'>
          <CustomTextField
            label={dictionary.filters.search}
            placeholder={dictionary.filters.searchPlaceholder}
            value={searchInput}
            onChange={event => setSearchInput(event.target.value)}
            className='is-full sm:is-[380px]'
            slotProps={{ input: { startAdornment: <i className='tabler-search' /> } }}
          />
          <div className='grid is-full grid-cols-2 gap-2 sm:flex sm:is-auto sm:flex-wrap sm:gap-3 sm:justify-end'>
            <TableFiltersPopover activeCount={activeFilters} locale={locale} paperClassName='lg:w-[380px]'>
              <CustomTextField
                select
                label={dictionary.filters.type}
                value={typeId}
                onChange={event => {
                  setTypeId(event.target.value)
                  setPage(0)
                }}
                className='is-full'
              >
                <MenuItem value=''>{dictionary.filters.allTypes}</MenuItem>
                {options.expenseTypes.map(type => (
                  <MenuItem key={type.id} value={type.id}>
                    {type.label}
                  </MenuItem>
                ))}
              </CustomTextField>
              <Autocomplete
                options={options.projects}
                value={options.projects.find(project => project.id === projectId) || null}
                onChange={(_, value) => {
                  setProjectId(value?.id || '')
                  setPage(0)
                }}
                getOptionLabel={option => `${option.project_code} · ${option.title}`}
                isOptionEqualToValue={(option, value) => option.id === value.id}
                renderInput={params => <CustomTextField {...params} label={dictionary.filters.project} />}
              />
              <Autocomplete
                options={options.staff}
                value={options.staff.find(staff => staff.id === staffId) || null}
                onChange={(_, value) => {
                  setStaffId(value?.id || '')
                  setPage(0)
                }}
                getOptionLabel={option => option.full_name}
                isOptionEqualToValue={(option, value) => option.id === value.id}
                renderInput={params => <CustomTextField {...params} label={dictionary.filters.staff} />}
              />
              <CustomTextField
                select
                label={dictionary.filters.status}
                value={approvalStatus}
                onChange={event => {
                  setApprovalStatus(event.target.value)
                  setPage(0)
                }}
                className='is-full'
              >
                <MenuItem value=''>{dictionary.filters.allStatuses}</MenuItem>
                {Object.entries(dictionary.status).map(([value, label]) => (
                  <MenuItem key={value} value={value}>
                    {label}
                  </MenuItem>
                ))}
              </CustomTextField>
              <div className='grid grid-cols-1 gap-2.5 lg:grid-cols-2'>
                <CustomDatePicker
                  label={dictionary.filters.startDate}
                  value={startDate}
                  onChange={value => {
                    setStartDate(value || '')
                    setPage(0)
                  }}
                  locale={locale}
                  className='is-full'
                />
                <CustomDatePicker
                  label={dictionary.filters.endDate}
                  value={endDate}
                  onChange={value => {
                    setEndDate(value || '')
                    setPage(0)
                  }}
                  locale={locale}
                  className='is-full'
                />
              </div>
              {activeFilters > 0 && (
                <Button variant='tonal' color='secondary' onClick={resetFilters}>
                  {dictionary.filters.clear}
                </Button>
              )}
            </TableFiltersPopover>
            {selectedExpenses.length > 0 ? (
              <>
                <Button
                  variant='contained'
                  endIcon={<i className='tabler-chevron-down' />}
                  onClick={event => setBulkMenuAnchor(event.currentTarget)}
                >
                  {dictionary.actions.selected.replace('{count}', selectedExpenses.length)}
                </Button>
                <Menu anchorEl={bulkMenuAnchor} open={Boolean(bulkMenuAnchor)} onClose={() => setBulkMenuAnchor(null)}>
                  {canApprove && selectionIsPending && (
                    <MenuItem onClick={() => openTransition(selectedExpenses, 'APPROVE')}>
                      <i className='tabler-check me-2 text-success' /> {dictionary.actions.approveSelected}
                    </MenuItem>
                  )}
                  {canReject && selectionIsPending && (
                    <MenuItem onClick={() => openTransition(selectedExpenses, 'REJECT')}>
                      <i className='tabler-x me-2 text-error' /> {dictionary.actions.rejectSelected}
                    </MenuItem>
                  )}
                  {canPay && selectionIsApproved && (
                    <MenuItem onClick={() => openTransition(selectedExpenses, 'PAY')}>
                      <i className='tabler-cash me-2 text-success' /> {dictionary.actions.markSelectedPaid}
                    </MenuItem>
                  )}
                  {!selectionIsPending && !selectionIsApproved && (
                    <MenuItem disabled className='max-is-[260px] whitespace-normal text-textSecondary'>
                      <i className='tabler-info-circle me-2 shrink-0' /> {dictionary.actions.noBulkAction}
                    </MenuItem>
                  )}
                </Menu>
              </>
            ) : canCreate ? (
              <Button
                data-tour='primary-action-btn'
                variant='contained'
                startIcon={<i className='tabler-plus' />}
                onClick={openCreate}
              >
                {dictionary.actions.add}
              </Button>
            ) : null}
          </div>
        </CardContent>
        <FinanceExpenseTable
          data={data}
          loading={loading}
          page={page}
          rowsPerPage={rowsPerPage}
          locale={locale}
          dictionary={dictionary}
          canCreate={canCreate}
          canUpdate={canUpdate}
          canDelete={canDelete}
          canApprove={canApprove}
          canReject={canReject}
          canPay={canPay}
          canReverse={canReverse}
          canPrint={canPrint && canViewAmounts}
          canViewAmounts={canViewAmounts}
          onPageChange={(_, value) => setPage(value)}
          onRowsPerPageChange={event => {
            setRowsPerPage(Number(event.target.value))
            setPage(0)
          }}
          onView={expense => setDetailId(expense.id)}
          onPrint={setPrintTarget}
          onEdit={openEdit}
          onDelete={setDeleteTarget}
          onApprove={expense => openTransition(expense, 'APPROVE')}
          onReject={expense => openTransition(expense, 'REJECT')}
          onPay={expense => openTransition(expense, 'PAY')}
          onRefund={setRefundTarget}
          onManageReceipt={setReceiptTarget}
          onAdd={openCreate}
          selectedIds={selectedIds}
          onSelectionChange={setSelectedIds}
        />
      </Card>

      <FinanceExpenseFormDrawer
        open={formOpen}
        expense={editing}
        options={options}
        locale={locale}
        dictionary={dictionary}
        onClose={() => setFormOpen(false)}
        onSaved={refresh}
      />
      <FinanceExpenseDetailModal
        open={Boolean(detailId)}
        expenseId={detailId}
        locale={locale}
        baseCurrency={data.baseCurrency}
        dictionary={dictionary}
        canUpdate={canUpdate}
        canApprove={canApprove}
        canReject={canReject}
        canPay={canPay}
        canReverse={canReverse}
        canDownloadAttachment={canDownloadAttachment}
        refreshKey={detailRefresh}
        onClose={() => setDetailId(null)}
        onEdit={expense => {
          setDetailId(null)
          openEdit(expense)
        }}
        onApprove={expense => openTransition(expense, 'APPROVE')}
        onReject={expense => openTransition(expense, 'REJECT')}
        onPay={expense => openTransition(expense, 'PAY')}
        onRefund={setRefundTarget}
        onManageReceipt={setReceiptTarget}
        onReceiptChanged={refresh}
      />
      <FinanceExpenseReceiptDialog
        open={Boolean(receiptTarget)}
        expense={receiptTarget}
        locale={locale}
        dictionary={dictionary}
        canManage={canUpdate}
        onClose={() => setReceiptTarget(null)}
        onChanged={refresh}
      />
      <FinanceExpenseRefundDialog
        open={Boolean(refundTarget)}
        expense={refundTarget}
        paymentMethods={options.paymentMethods}
        locale={locale}
        dictionary={dictionary}
        onClose={() => setRefundTarget(null)}
        onSaved={refresh}
      />
      <FinanceExpensePrintModal
        open={Boolean(printTarget)}
        expense={printTarget}
        setup={setup}
        locale={locale}
        dictionary={dictionary}
        onClose={() => setPrintTarget(null)}
      />
      <ConfirmationDeleteModal
        open={Boolean(deleteTarget)}
        title={dictionary.delete.title}
        description={dictionary.delete.description}
        itemName={deleteTarget?.details}
        confirmText={dictionary.actions.delete}
        cancelText={dictionary.actions.cancel}
        loading={deleting}
        onConfirm={remove}
        onClose={() => setDeleteTarget(null)}
      />
      <ConfirmationDeleteModal
        open={Boolean(transitionTarget && transitionType === 'APPROVE')}
        title={dictionary.workflow.approveTitle}
        description={dictionary.workflow.approveConfirmation.replace(
          '{voucher}',
          transitionTarget?.voucher_number || ''
        )}
        confirmText={dictionary.actions.approve}
        cancelText={dictionary.actions.cancel}
        color='success'
        loading={transitioning}
        onConfirm={runTransition}
        onClose={() => setTransitionTarget(null)}
      />
      <ConfirmationDeleteModal
        open={Boolean(transitionTarget && transitionType === 'REJECT')}
        title={dictionary.workflow.rejectTitle}
        description={dictionary.workflow.rejectConfirmation.replace(
          '{voucher}',
          transitionTarget?.voucher_number || ''
        )}
        confirmText={dictionary.actions.reject}
        cancelText={dictionary.actions.cancel}
        color='error'
        loading={transitioning}
        confirmDisabled={!transitionValue.trim()}
        onConfirm={runTransition}
        onClose={() => setTransitionTarget(null)}
      >
        <CustomTextField
          required
          fullWidth
          multiline
          minRows={3}
          label={dictionary.fields.rejectionReason}
          value={transitionValue}
          onChange={event => setTransitionValue(event.target.value)}
          error={Boolean(transitionValue && !transitionValue.trim())}
          helperText={transitionValue && !transitionValue.trim() ? dictionary.validation.required : undefined}
        />
      </ConfirmationDeleteModal>
      <Dialog
        open={Boolean(transitionTarget && transitionType === 'PAY')}
        onClose={transitioning ? undefined : () => setTransitionTarget(null)}
        fullWidth
        maxWidth='xs'
        PaperProps={{ className: 'form-dialog-paper w-[calc(100%-32px)] max-w-[500px]' }}
      >
        <DialogTitle>
          {
            dictionary.workflow[
              transitionType === 'APPROVE' ? 'approveTitle' : transitionType === 'REJECT' ? 'rejectTitle' : 'payTitle'
            ]
          }
        </DialogTitle>
        <DialogContent dividers className='form-dialog-grid grid grid-cols-12 gap-4'>
          <CustomTextField
            fullWidth
            select
            label={dictionary.fields.paymentMethod}
            value={transitionValue}
            onChange={event => setTransitionValue(event.target.value)}
            className='form-field-full'
          >
            {options.paymentMethods.map(method => (
              <MenuItem key={method.id} value={method.id}>
                {method.label}
              </MenuItem>
            ))}
          </CustomTextField>
        </DialogContent>
        <DialogActions>
          <Button variant='tonal' color='secondary' disabled={transitioning} onClick={() => setTransitionTarget(null)}>
            {dictionary.actions.cancel}
          </Button>
          <Button variant='contained' disabled={transitioning || !transitionValue} onClick={runTransition}>
            {dictionary.actions.markPaid}
          </Button>
        </DialogActions>
      </Dialog>
    </div>
  )
}

export default FinanceExpenseView
