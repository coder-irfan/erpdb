'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'

import Autocomplete from '@mui/material/Autocomplete'
import Button from '@mui/material/Button'
import Card from '@mui/material/Card'
import CardContent from '@mui/material/CardContent'
import MenuItem from '@mui/material/MenuItem'
import { toast } from 'sonner'

import CustomTextField from '@core/components/mui/TextField'
import { deleteContract, getContractFormOptions, getContracts, updateContractStatus } from '@/actions/contracts'
import ConfirmationDeleteModal from '@/components/dialogs/ConfirmationDeleteModal'
import CustomDatePicker from '@/components/inputs/CustomDatePicker'
import TableFiltersPopover from '@/components/table/TableFiltersPopover'

import ContractStatsCards from './ContractStatsCards'
import ContractDetailModal from './ContractDetailModal'
import ContractPrintModal from './ContractPrintModal'
import ContractTerminationDialog from './ContractTerminationDialog'
import WebsiteContractDrawer from './WebsiteContractDrawer'
import WebsiteContractsTable from './WebsiteContractsTable'

const EMPTY_DATA = {
  contracts: [],
  totalCount: 0,
  statuses: [],
  baseCurrency: 'AFN',
  summary: { activeCount: 0, expiringCount: 0, draftCount: 0, totalCount: 0 }
}

const EMPTY_OPTIONS = {
  clients: [],
  templates: [],
  clauses: [],
  serviceTypes: [],
  options: {
    CONTRACT_TYPES: [],
    CONTRACT_TYPE_CUSTOMER: [],
    CONTRACT_DURATION: [],
    CONTRACT_LANGUAGE: [],
    CONTRACT_STATUS: []
  },
  baseCurrency: 'AFN',
  exchangeRate: '65'
}

const WebsiteContractsView = ({
  locale,
  dictionary,
  websiteDictionary = {},
  technicalDictionary,
  serviceTypeValue = 'WEBSITE_DEVELOPMENT',
  statsVariant = 'website',
  DrawerComponent = WebsiteContractDrawer,
  TableComponent = WebsiteContractsTable,
  PrintComponent = ContractPrintModal,
  labelOptionCategory,
  setup,
  canCreate,
  canUpdate,
  canChangeStatus,
  canDelete,
  canPrint
}) => {
  const labels = technicalDictionary || websiteDictionary
  const [options, setOptions] = useState(EMPTY_OPTIONS)
  const [optionsLoading, setOptionsLoading] = useState(true)
  const [data, setData] = useState(EMPTY_DATA)
  const [searchInput, setSearchInput] = useState('')
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('ALL')
  const [clientId, setClientId] = useState('')
  const [fromDate, setFromDate] = useState('')
  const [toDate, setToDate] = useState('')
  const [page, setPage] = useState(0)
  const [rowsPerPage, setRowsPerPage] = useState(10)
  const [loading, setLoading] = useState(true)
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState(null)
  const [detailId, setDetailId] = useState(null)
  const [printId, setPrintId] = useState(null)
  const [deleteTarget, setDeleteTarget] = useState(null)
  const [deleting, setDeleting] = useState(false)
  const [statusUpdating, setStatusUpdating] = useState(null)
  const [terminationTarget, setTerminationTarget] = useState(null)
  const [detailRefresh, setDetailRefresh] = useState(0)
  const serviceTypeId = options.serviceTypes.find(item => item.value === serviceTypeValue)?.id

  const deliverableLabels = useMemo(
    () =>
      Object.fromEntries(
        (labelOptionCategory ? options.options[labelOptionCategory] || [] : []).map(item => [item.id, item.label])
      ),
    [labelOptionCategory, options.options]
  )

  useEffect(() => {
    const timeout = setTimeout(() => {
      setSearch(searchInput.trim())
      setPage(0)
    }, 350)

    return () => clearTimeout(timeout)
  }, [searchInput])

  const loadOptions = useCallback(async () => {
    setOptionsLoading(true)
    const result = await getContractFormOptions({ locale, serviceTypeValue })

    if (result.success) setOptions(result.data)
    else toast.error(result.error || dictionary.messages.optionsLoadFailed)
    setOptionsLoading(false)
  }, [dictionary.messages.optionsLoadFailed, locale, serviceTypeValue])

  const loadData = useCallback(async () => {
    if (!serviceTypeId) {
      if (!optionsLoading) setLoading(false)

      return
    }

    setLoading(true)

    const result = await getContracts({
      page: page + 1,
      limit: rowsPerPage,
      search,
      statusFilter,
      serviceTypeId,
      clientId,
      fromDate,
      toDate,
      scope: 'CUSTOMER',
      includeSummary: true,
      locale
    })

    if (result.success) setData(result.data)
    else toast.error(result.error || dictionary.messages.loadFailed)
    setLoading(false)
  }, [
    clientId,
    dictionary.messages.loadFailed,
    fromDate,
    locale,
    optionsLoading,
    page,
    rowsPerPage,
    search,
    serviceTypeId,
    statusFilter,
    toDate
  ])

  useEffect(() => {
    loadOptions()
  }, [loadOptions])
  useEffect(() => {
    loadData()
  }, [loadData])

  const refresh = async () => {
    await Promise.all([loadOptions(), loadData()])
    setDetailRefresh(value => value + 1)
  }

  const openCreate = () => {
    setEditing(null)
    setFormOpen(true)
  }

  const performStatusChange = async (contract, statusId, reason = '', effectiveDate = '') => {
    if (statusId === contract.status_id) return
    setStatusUpdating(contract.id)

    const result = await updateContractStatus(contract.id, statusId, {
      locale,
      reason,
      effective_date: effectiveDate,
      scope: 'CUSTOMER'
    })

    setStatusUpdating(null)
    if (!result.success) return toast.error(result.error || dictionary.messages.operationFailed)
    toast.success(
      result.data?.terminatedProjectCount
        ? dictionary.messages.terminatedWithOperationalLocks.replace(
            '{count}',
            String(result.data.terminatedProjectCount)
          )
        : result.message
    )
    setTerminationTarget(null)
    await refresh()
  }

  const changeStatus = (contract, statusId) => {
    if (data.statuses.find(item => item.id === statusId)?.value === 'TERMINATED')
      return setTerminationTarget({ contract, statusId })

    return performStatusChange(contract, statusId)
  }

  const remove = async () => {
    setDeleting(true)
    const result = await deleteContract(deleteTarget.id, { locale, scope: 'CUSTOMER' })

    setDeleting(false)
    if (!result.success) return toast.error(result.error || dictionary.messages.operationFailed)
    toast.success(result.message)
    setDeleteTarget(null)
    await loadData()
  }

  const statusFilters = useMemo(
    () => [
      ['ALL', dictionary.filters.allStatuses],
      ['ACTIVE', dictionary.tabs.active],
      ['EXPIRING', dictionary.tabs.expiring],
      ['DRAFT', dictionary.tabs.draft],
      ['EXPIRED', dictionary.tabs.expired]
    ],
    [dictionary]
  )

  const activeFilterCount =
    Number(Boolean(searchInput.trim())) +
    Number(statusFilter !== 'ALL') +
    Number(Boolean(clientId)) +
    Number(Boolean(fromDate || toDate))

  return (
    <div className='flex flex-col gap-4'>
      <ContractStatsCards
        summary={data.summary}
        locale={locale}
        currency={data.baseCurrency}
        dictionary={dictionary}
        variant={statsVariant}
        websiteDictionary={websiteDictionary}
        databaseDictionary={labels}
        graphicDictionary={labels}
      />
      <Card className='overflow-hidden rounded-2xl border border-divider/80 shadow-sm'>
        <CardContent className='flex flex-wrap items-center justify-between gap-4'>
          <CustomTextField
            label={dictionary.filters.search}
            placeholder={labels.searchPlaceholder || 'Search technical contracts…'}
            value={searchInput}
            onChange={event => setSearchInput(event.target.value)}
            className='is-full sm:is-[360px]'
            slotProps={{ input: { startAdornment: <i className='tabler-search' /> } }}
          />
          <div className='flex flex-wrap gap-3'>
            <TableFiltersPopover activeCount={activeFilterCount} locale={locale}>
              <CustomTextField
                select
                label={dictionary.filters.status}
                value={statusFilter}
                onChange={event => {
                  setStatusFilter(event.target.value)
                  setPage(0)
                }}
              >
                {statusFilters.map(([value, label]) => (
                  <MenuItem key={value} value={value}>
                    {label}
                  </MenuItem>
                ))}
              </CustomTextField>
              <Autocomplete
                options={options.clients}
                value={options.clients.find(client => client.id === clientId) || null}
                onChange={(_, value) => {
                  setClientId(value?.id || '')
                  setPage(0)
                }}
                getOptionLabel={item => item.company_name}
                isOptionEqualToValue={(a, b) => a.id === b.id}
                renderInput={params => <CustomTextField {...params} label={dictionary.filters.client} />}
              />
              <div className='grid grid-cols-1 gap-3 sm:grid-cols-2'>
                <CustomDatePicker
                  locale={locale}
                  label={dictionary.filters.fromDate}
                  value={fromDate}
                  onChange={value => {
                    setFromDate(value)
                    setPage(0)
                  }}
                />
                <CustomDatePicker
                  locale={locale}
                  label={dictionary.filters.toDate}
                  value={toDate}
                  onChange={value => {
                    setToDate(value)
                    setPage(0)
                  }}
                />
              </div>
              {activeFilterCount > 0 && (
                <Button
                  variant='tonal'
                  color='secondary'
                  onClick={() => {
                    setSearchInput('')
                    setSearch('')
                    setStatusFilter('ALL')
                    setClientId('')
                    setFromDate('')
                    setToDate('')
                    setPage(0)
                  }}
                >
                  {dictionary.filters.clear}
                </Button>
              )}
            </TableFiltersPopover>
            {canCreate && (
              <Button variant='contained' startIcon={<i className='tabler-plus' />} onClick={openCreate}>
                {labels.add || 'Add Contract'}
              </Button>
            )}
          </div>
        </CardContent>
        {!serviceTypeId && !loading && !optionsLoading ? (
          <CardContent className='text-error'>
            {labels.serviceTypeMissing || 'The contract service type is not configured.'}
          </CardContent>
        ) : (
          <TableComponent
            data={data}
            loading={loading || optionsLoading}
            statusUpdating={statusUpdating}
            page={page}
            rowsPerPage={rowsPerPage}
            locale={locale}
            dictionary={dictionary}
            websiteDictionary={websiteDictionary}
            databaseDictionary={labels}
            graphicDictionary={labels}
            deliverableLabels={deliverableLabels}
            canCreate={canCreate}
            canUpdate={canUpdate}
            canChangeStatus={canChangeStatus}
            canDelete={canDelete}
            canPrint={canPrint}
            onPageChange={(_, value) => setPage(value)}
            onRowsPerPageChange={event => {
              setRowsPerPage(Number(event.target.value))
              setPage(0)
            }}
            onView={row => setDetailId(row.id)}
            onPrint={row => setPrintId(row.id)}
            onEdit={row => {
              setEditing(row)
              setFormOpen(true)
            }}
            onDelete={setDeleteTarget}
            onStatusChange={changeStatus}
            onAdd={openCreate}
          />
        )}
      </Card>
      <DrawerComponent
        open={formOpen}
        contract={editing}
        formOptions={options}
        locale={locale}
        dictionary={dictionary}
        technicalDictionary={labels}
        websiteDictionary={websiteDictionary}
        databaseDictionary={labels}
        graphicDictionary={labels}
        deliverableLabels={deliverableLabels}
        onClose={() => setFormOpen(false)}
        onSaved={refresh}
      />
      <ContractDetailModal
        open={Boolean(detailId)}
        contractId={detailId}
        locale={locale}
        baseCurrency={data.baseCurrency}
        dictionary={dictionary}
        technicalDictionary={labels}
        canUpdate={canUpdate}
        deliverableLabels={deliverableLabels}
        refreshKey={detailRefresh}
        contractContext='CUSTOMER'
        onClose={() => setDetailId(null)}
        onEdit={row => {
          setEditing(row)
          setFormOpen(true)
        }}
      />
      <PrintComponent
        open={Boolean(printId)}
        contractId={printId}
        setup={setup}
        locale={locale}
        dictionary={dictionary}
        technicalDictionary={labels}
        deliverableLabels={deliverableLabels}
        onClose={() => setPrintId(null)}
      />
      <ConfirmationDeleteModal
        open={Boolean(deleteTarget)}
        title={dictionary.delete.title}
        description={dictionary.delete.description}
        itemName={deleteTarget?.contract_number}
        confirmText={dictionary.actions.delete}
        cancelText={dictionary.actions.cancel}
        loading={deleting}
        onConfirm={remove}
        onClose={() => setDeleteTarget(null)}
      />
      <ContractTerminationDialog
        open={Boolean(terminationTarget)}
        contract={terminationTarget?.contract}
        dictionary={dictionary}
        locale={locale}
        maxWidth='xs'
        loading={Boolean(terminationTarget && statusUpdating === terminationTarget.contract.id)}
        onClose={() => setTerminationTarget(null)}
        onConfirm={(reason, effectiveDate) =>
          performStatusChange(terminationTarget.contract, terminationTarget.statusId, reason, effectiveDate)
        }
      />
    </div>
  )
}

export default WebsiteContractsView
