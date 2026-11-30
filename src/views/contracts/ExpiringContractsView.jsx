'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'

import Button from '@mui/material/Button'
import Card from '@mui/material/Card'
import CardContent from '@mui/material/CardContent'
import MenuItem from '@mui/material/MenuItem'
import { toast } from 'sonner'

import CustomTextField from '@core/components/mui/TextField'
import { getContractFormOptions, getExpiringContracts, updateContractStatus } from '@/actions/contracts'
import TableFiltersPopover from '@/components/table/TableFiltersPopover'
import { hasAgencyServices } from '@/libs/appMode'

import ContractStatsCards from './ContractStatsCards'
import ContractDetailModal from './ContractDetailModal'
import ContractPrintModal from './ContractPrintModal'
import ContractTerminationDialog from './ContractTerminationDialog'
import GraphicDesignContractPrintModal from './GraphicDesignContractPrintModal'
import HostingContractPrintModal from './HostingContractPrintModal'
import ExpiringContractsTable from './tables/ExpiringContractsTable'

const EMPTY_DATA = {
  contracts: [],
  totalCount: 0,
  statuses: [],
  serviceTypes: [],
  baseCurrency: 'AFN',
  summary: { totalExpiring: 0, expiringCount: 0, overdueCount: 0, expiringValue: 0 }
}

const agencyServicesEnabled = hasAgencyServices()

const ExpiringContractsView = ({
  locale,
  dictionary,
  expiringDictionary,
  serviceDictionaries,
  setup,
  canChangeStatus,
  canPrint
}) => {
  const [data, setData] = useState(EMPTY_DATA)
  const [formOptions, setFormOptions] = useState({ options: {} })
  const [searchInput, setSearchInput] = useState('')
  const [search, setSearch] = useState('')
  const [serviceTypeId, setServiceTypeId] = useState('')
  const [statusFilter, setStatusFilter] = useState('ALL')
  const [page, setPage] = useState(0)
  const [rowsPerPage, setRowsPerPage] = useState(10)
  const [loading, setLoading] = useState(true)
  const [detailId, setDetailId] = useState(null)
  const [detailRefresh, setDetailRefresh] = useState(0)
  const [printTarget, setPrintTarget] = useState(null)
  const [statusUpdating, setStatusUpdating] = useState(null)
  const [terminationTarget, setTerminationTarget] = useState(null)

  useEffect(() => {
    const timer = setTimeout(() => {
      setSearch(searchInput.trim())
      setPage(0)
    }, 350)

    return () => clearTimeout(timer)
  }, [searchInput])

  const loadData = useCallback(async () => {
    setLoading(true)

    const result = await getExpiringContracts({
      page: page + 1,
      limit: rowsPerPage,
      search,
      serviceTypeId,
      statusFilter,
      includeSummary: true,
      locale
    })

    if (result.success) setData(result.data)
    else toast.error(result.error || dictionary.messages.loadFailed)
    setLoading(false)
  }, [dictionary.messages.loadFailed, locale, page, rowsPerPage, search, serviceTypeId, statusFilter])

  const loadOptions = useCallback(async () => {
    const result = await getContractFormOptions({ locale })

    if (result.success) setFormOptions(result.data)
  }, [locale])

  useEffect(() => {
    loadData()
  }, [loadData])
  useEffect(() => {
    loadOptions()
  }, [loadOptions])

  const refresh = async () => {
    await loadData()
    setDetailRefresh(value => value + 1)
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
    toast.success(result.message)
    setTerminationTarget(null)
    await refresh()
  }

  const changeStatus = (contract, statusId) =>
    data.statuses.find(item => item.id === statusId)?.value === 'TERMINATED'
      ? setTerminationTarget({ contract, statusId })
      : performStatusChange(contract, statusId)

  const clearFilters = () => {
    setSearchInput('')
    setSearch('')
    setServiceTypeId('')
    setStatusFilter('ALL')
    setPage(0)
  }

  const activeFilterCount =
    Number(Boolean(searchInput.trim())) +
    Number(agencyServicesEnabled && Boolean(serviceTypeId)) +
    Number(statusFilter !== 'ALL')

  const planLabels = useMemo(
    () => Object.fromEntries((formOptions.options.HOSTING_PLAN || []).map(item => [item.id, item.label])),
    [formOptions.options.HOSTING_PLAN]
  )

  const deliverableLabels = useMemo(
    () => Object.fromEntries((formOptions.options.GRAPHIC_DESIGN_DELIVERABLE || []).map(item => [item.id, item.label])),
    [formOptions.options.GRAPHIC_DESIGN_DELIVERABLE]
  )

  const printType = printTarget?.service_type?.value

  return (
    <div className='flex flex-col gap-4'>
      <ContractStatsCards
        summary={data.summary}
        locale={locale}
        currency={data.baseCurrency}
        dictionary={dictionary}
        variant='expiring'
        expiringDictionary={expiringDictionary}
      />
      <Card className='overflow-hidden rounded-2xl border border-divider/80 shadow-sm'>
        <CardContent className='flex flex-wrap items-center justify-between gap-4'>
          <CustomTextField
            label={dictionary.filters.search}
            placeholder={expiringDictionary.searchPlaceholder}
            value={searchInput}
            onChange={event => setSearchInput(event.target.value)}
            className='is-full sm:is-[380px]'
            slotProps={{ input: { startAdornment: <i className='tabler-search' /> } }}
          />
          <TableFiltersPopover activeCount={activeFilterCount} locale={locale}>
            {agencyServicesEnabled && (
              <CustomTextField
                select
                label={expiringDictionary.serviceType}
                value={serviceTypeId}
                onChange={event => {
                  setServiceTypeId(event.target.value)
                  setPage(0)
                }}
              >
                <MenuItem value=''>{expiringDictionary.allServices}</MenuItem>
                {data.serviceTypes.map(item => (
                  <MenuItem key={item.id} value={item.id}>
                    {expiringDictionary.serviceTypeLabels?.[item.value] || item.label}
                  </MenuItem>
                ))}
              </CustomTextField>
            )}
            <CustomTextField
              select
              label={expiringDictionary.statusFilter}
              value={statusFilter}
              onChange={event => {
                setStatusFilter(event.target.value)
                setPage(0)
              }}
            >
              <MenuItem value='ALL'>{expiringDictionary.allStatuses}</MenuItem>
              <MenuItem value='ACTIVE'>{expiringDictionary.active}</MenuItem>
              <MenuItem value='EXPIRING'>{expiringDictionary.expiringSoon}</MenuItem>
              <MenuItem value='EXPIRED'>{expiringDictionary.expired}</MenuItem>
            </CustomTextField>
            {activeFilterCount > 0 && (
              <Button variant='tonal' color='secondary' onClick={clearFilters}>
                {dictionary.filters.clear}
              </Button>
            )}
          </TableFiltersPopover>
        </CardContent>
        <ExpiringContractsTable
          data={data}
          loading={loading}
          statusUpdating={statusUpdating}
          page={page}
          rowsPerPage={rowsPerPage}
          locale={locale}
          dictionary={dictionary}
          expiringDictionary={expiringDictionary}
          canChangeStatus={canChangeStatus}
          canPrint={canPrint}
          onPageChange={(_, value) => setPage(value)}
          onRowsPerPageChange={event => {
            setRowsPerPage(Number(event.target.value))
            setPage(0)
          }}
          onView={row => setDetailId(row.id)}
          onPrint={setPrintTarget}
          onStatusChange={changeStatus}
        />
      </Card>
      <ContractDetailModal
        open={Boolean(detailId)}
        contractId={detailId}
        locale={locale}
        baseCurrency={data.baseCurrency}
        dictionary={dictionary}
        canUpdate={false}
        deliverableLabels={deliverableLabels}
        refreshKey={detailRefresh}
        contractContext='CUSTOMER'
        onClose={() => setDetailId(null)}
      />
      {printType === 'HOSTING_DOMAIN' ? (
        <HostingContractPrintModal
          open
          contractId={printTarget.id}
          setup={setup}
          locale={locale}
          dictionary={dictionary}
          hostingDictionary={serviceDictionaries.hosting}
          planLabels={planLabels}
          onClose={() => setPrintTarget(null)}
        />
      ) : printType === 'GRAPHIC_DESIGN' ? (
        <GraphicDesignContractPrintModal
          open
          contractId={printTarget.id}
          setup={setup}
          locale={locale}
          dictionary={dictionary}
          technicalDictionary={serviceDictionaries.graphic}
          deliverableLabels={deliverableLabels}
          onClose={() => setPrintTarget(null)}
        />
      ) : (
        <ContractPrintModal
          open={Boolean(printTarget)}
          contractId={printTarget?.id}
          setup={setup}
          locale={locale}
          dictionary={dictionary}
          technicalDictionary={
            printType === 'DATABASE'
              ? serviceDictionaries.database
              : printType === 'WEBSITE_DEVELOPMENT'
                ? serviceDictionaries.website
                : undefined
          }
          onClose={() => setPrintTarget(null)}
        />
      )}
      <ContractTerminationDialog
        open={Boolean(terminationTarget)}
        contract={terminationTarget?.contract}
        dictionary={dictionary}
        locale={locale}
        loading={Boolean(terminationTarget && statusUpdating === terminationTarget.contract.id)}
        onClose={() => setTerminationTarget(null)}
        onConfirm={(reason, effectiveDate) =>
          performStatusChange(terminationTarget.contract, terminationTarget.statusId, reason, effectiveDate)
        }
      />
    </div>
  )
}

export default ExpiringContractsView
