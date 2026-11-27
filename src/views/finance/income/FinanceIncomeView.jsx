'use client'

import { useCallback, useEffect, useState } from 'react'

import Autocomplete from '@mui/material/Autocomplete'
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
import { toast } from 'sonner'

import CustomTextField from '@core/components/mui/TextField'
import {
  deleteFinanceIncome,
  getFinanceIncomeFormOptions,
  getFinanceIncomes,
  markFinanceIncomePaid
} from '@/actions/financeIncome'
import ConfirmationDeleteModal from '@/components/dialogs/ConfirmationDeleteModal'
import CustomDatePicker from '@/components/inputs/CustomDatePicker'
import TableFiltersPopover from '@/components/table/TableFiltersPopover'

import FinanceIncomeDetailModal from './FinanceIncomeDetailModal'
import FinanceIncomeFormDrawer from './FinanceIncomeFormDrawer'
import FinanceIncomePrintModal from './FinanceIncomePrintModal'
import FinanceIncomeReversalDialog from './FinanceIncomeReversalDialog'
import FinanceIncomeStatsCards from './FinanceIncomeStatsCards'
import FinanceIncomeTable from './FinanceIncomeTable'

const EMPTY_DATA = {
  incomes: [],
  totalCount: 0,
  baseCurrency: 'AFN',
  summary: {
    totalIncome: 0,
    totalCollected: 0,
    pendingReceivables: 0,
    overdueReceivables: 0,
    refundTotal: 0,
    refundCount: 0,
    refundMonth: 0,
    refundAverage: 0
  }
}

const EMPTY_OPTIONS = {
  clients: [],
  projects: [],
  contracts: [],
  invoices: [],
  staff: [],
  incomeTypes: [],
  paymentMethods: [],
  currentStaffId: null,
  baseCurrency: 'AFN',
  exchangeRate: '65.0000'
}

const FinanceIncomeView = ({
  locale,
  dictionary,
  invoiceDictionary,
  canCreate,
  canUpdate,
  canMarkPaid,
  canReverse,
  canDelete,
  canPrint,
  canViewAmounts,
  setup
}) => {
  const listTabs = dictionary.listTabs || { incomes: 'Income', refunds: 'Refunds' }
  const [searchInput, setSearchInput] = useState('')
  const [search, setSearch] = useState('')
  const [clientId, setClientId] = useState('')
  const [projectId, setProjectId] = useState('')
  const [typeId, setTypeId] = useState('')
  const [status, setStatus] = useState('')
  const [recordKind, setRecordKind] = useState('INCOMES')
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
  const [busyId, setBusyId] = useState(null)
  const [printTarget, setPrintTarget] = useState(null)
  const [reversalTarget, setReversalTarget] = useState(null)
  const [markPaidTarget, setMarkPaidTarget] = useState(null)
  const [markPaidMethodId, setMarkPaidMethodId] = useState('')

  useEffect(() => {
    const timeout = setTimeout(() => {
      setSearch(searchInput.trim())
      setPage(0)
    }, 350)

    return () => clearTimeout(timeout)
  }, [searchInput])

  const loadData = useCallback(async () => {
    setLoading(true)

    const result = await getFinanceIncomes({
      page: page + 1,
      limit: rowsPerPage,
      search,
      clientId,
      projectId,
      typeId,
      status,
      recordKind,
      startDate,
      endDate,
      locale
    })

    if (result.success) setData(result.data)
    else toast.error(result.error || dictionary.messages.loadFailed)
    setLoading(false)
  }, [
    clientId,
    dictionary.messages.loadFailed,
    endDate,
    locale,
    page,
    projectId,
    rowsPerPage,
    recordKind,
    search,
    startDate,
    status,
    typeId
  ])

  const loadOptions = useCallback(async () => {
    const result = await getFinanceIncomeFormOptions({ locale })

    if (!result.success) return toast.error(result.error || dictionary.messages.optionsLoadFailed)
    setOptions(result.data)
  }, [dictionary.messages.optionsLoadFailed, locale])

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

  const openCreate = () => {
    setPage(0)
    setEditing(null)
    setFormOpen(true)
  }

  const openEdit = income => {
    setEditing(income)
    setFormOpen(true)
  }

  const openMarkPaid = income => {
    setMarkPaidTarget(income)
    setMarkPaidMethodId(
      income.payment_method_id ||
        options.paymentMethods.find(item => item.is_default)?.id ||
        options.paymentMethods[0]?.id ||
        ''
    )
  }

  const markPaid = async () => {
    if (!markPaidTarget || !markPaidMethodId) return toast.error(dictionary.validation.required)

    const income = markPaidTarget

    setBusyId(income.id)
    const result = await markFinanceIncomePaid(income.id, { locale, payment_method_id: markPaidMethodId })

    if (result.success) {
      toast.success(result.message)
      setMarkPaidTarget(null)
      await refresh()
    } else toast.error(result.error || dictionary.messages.operationFailed)

    setBusyId(null)
  }

  const remove = async () => {
    if (!deleteTarget) return

    setDeleting(true)
    const result = await deleteFinanceIncome(deleteTarget.id, { locale })

    if (result.success) {
      toast.success(result.message)
      if (detailId === deleteTarget.id) setDetailId(null)
      setDeleteTarget(null)
      await refresh()
    } else toast.error(result.error || dictionary.messages.operationFailed)

    setDeleting(false)
  }

  const activeFilters = [searchInput.trim(), clientId, projectId, typeId, status, startDate, endDate].filter(
    Boolean
  ).length

  const resetFilters = () => {
    setSearchInput('')
    setSearch('')
    setClientId('')
    setProjectId('')
    setTypeId('')
    setStatus('')
    setStartDate('')
    setEndDate('')
    setPage(0)
  }

  return (
    <div className='flex flex-col gap-4'>
      {canViewAmounts && (
        <FinanceIncomeStatsCards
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
            setStatus('')
            setPage(0)
          }}
        >
          <Tab
            value='INCOMES'
            icon={<i className='tabler-receipt-2' />}
            iconPosition='start'
            label={listTabs.incomes}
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
              <Autocomplete
                options={options.clients}
                value={options.clients.find(client => client.id === clientId) || null}
                onChange={(_, value) => {
                  setClientId(value?.id || '')
                  if (
                    projectId &&
                    value &&
                    options.projects.find(project => project.id === projectId)?.client_id !== value.id
                  )
                    setProjectId('')
                  setPage(0)
                }}
                getOptionLabel={option => option.company_name}
                isOptionEqualToValue={(option, value) => option.id === value.id}
                renderInput={params => <CustomTextField {...params} label={dictionary.filters.client} />}
              />
              <CustomTextField
                select
                label={dictionary.filters.project}
                value={projectId}
                onChange={event => {
                  setProjectId(event.target.value)
                  setPage(0)
                }}
                className='is-full'
              >
                <MenuItem value=''>{dictionary.filters.allProjects}</MenuItem>
                {options.projects
                  .filter(project => !clientId || project.client_id === clientId)
                  .map(project => (
                    <MenuItem key={project.id} value={project.id}>
                      {project.project_code} · {project.title}
                    </MenuItem>
                  ))}
              </CustomTextField>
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
                {options.incomeTypes.map(type => (
                  <MenuItem key={type.id} value={type.id}>
                    {type.label}
                  </MenuItem>
                ))}
              </CustomTextField>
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
            {canCreate && (
              <Button
                data-tour='primary-action-btn'
                variant='contained'
                startIcon={<i className='tabler-plus' />}
                onClick={openCreate}
              >
                {dictionary.actions.add}
              </Button>
            )}
          </div>
        </CardContent>
        <FinanceIncomeTable
          data={data}
          loading={loading}
          busyId={busyId}
          page={page}
          rowsPerPage={rowsPerPage}
          locale={locale}
          dictionary={dictionary}
          canCreate={canCreate}
          canUpdate={canUpdate}
          canMarkPaid={canMarkPaid}
          canReverse={canReverse}
          canDelete={canDelete}
          canPrint={canPrint && canViewAmounts}
          canViewAmounts={canViewAmounts}
          onPageChange={(_, value) => setPage(value)}
          onRowsPerPageChange={event => {
            setRowsPerPage(Number(event.target.value))
            setPage(0)
          }}
          onView={income => setDetailId(income.id)}
          onPrint={setPrintTarget}
          onEdit={openEdit}
          onMarkPaid={openMarkPaid}
          onReverse={setReversalTarget}
          onDelete={setDeleteTarget}
          onAdd={openCreate}
        />
      </Card>

      <FinanceIncomeFormDrawer
        open={formOpen}
        income={editing}
        options={options}
        locale={locale}
        dictionary={dictionary}
        onClose={() => setFormOpen(false)}
        onSaved={refresh}
      />
      <FinanceIncomeDetailModal
        open={Boolean(detailId)}
        incomeId={detailId}
        locale={locale}
        baseCurrency={data.baseCurrency}
        dictionary={dictionary}
        canUpdate={canUpdate}
        refreshKey={detailRefresh}
        onClose={() => setDetailId(null)}
        onEdit={income => {
          setDetailId(null)
          openEdit(income)
        }}
      />
      <FinanceIncomePrintModal
        open={Boolean(printTarget)}
        income={printTarget}
        setup={setup}
        locale={locale}
        dictionary={dictionary}
        invoiceDictionary={invoiceDictionary}
        onClose={() => setPrintTarget(null)}
      />
      <FinanceIncomeReversalDialog
        open={Boolean(reversalTarget)}
        income={reversalTarget}
        locale={locale}
        dictionary={dictionary}
        onClose={() => setReversalTarget(null)}
        onSaved={refresh}
      />
      <Dialog
        open={Boolean(markPaidTarget)}
        onClose={busyId ? undefined : () => setMarkPaidTarget(null)}
        fullWidth
        maxWidth='xs'
        PaperProps={{ className: 'form-dialog-paper w-[calc(100%-32px)] max-w-[500px]' }}
      >
        <DialogTitle>{dictionary.actions.markPaid}</DialogTitle>
        <DialogContent dividers>
          <CustomTextField
            fullWidth
            select
            label={dictionary.fields.paymentMethod}
            value={markPaidMethodId}
            onChange={event => setMarkPaidMethodId(event.target.value)}
          >
            {options.paymentMethods.map(method => (
              <MenuItem key={method.id} value={method.id}>
                {method.label}
              </MenuItem>
            ))}
          </CustomTextField>
        </DialogContent>
        <DialogActions>
          <Button variant='tonal' color='secondary' disabled={Boolean(busyId)} onClick={() => setMarkPaidTarget(null)}>
            {dictionary.actions.cancel}
          </Button>
          <Button variant='contained' disabled={Boolean(busyId) || !markPaidMethodId} onClick={markPaid}>
            {dictionary.actions.markPaid}
          </Button>
        </DialogActions>
      </Dialog>
      <ConfirmationDeleteModal
        open={Boolean(deleteTarget)}
        title={dictionary.delete.title}
        description={dictionary.delete.description}
        itemName={deleteTarget?.name}
        confirmText={dictionary.actions.delete}
        cancelText={dictionary.actions.cancel}
        loading={deleting}
        onConfirm={remove}
        onClose={() => setDeleteTarget(null)}
      />
    </div>
  )
}

export default FinanceIncomeView
