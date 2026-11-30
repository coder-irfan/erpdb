'use client'

import { useCallback, useEffect, useState } from 'react'

import Card from '@mui/material/Card'
import CardContent from '@mui/material/CardContent'
import Chip from '@mui/material/Chip'
import Typography from '@mui/material/Typography'
import Button from '@mui/material/Button'
import { toast } from 'sonner'

import CustomTextField from '@core/components/mui/TextField'
import { getContracts } from '@/actions/contracts'
import CustomDatePicker from '@/components/inputs/CustomDatePicker'
import TableFiltersPopover from '@/components/table/TableFiltersPopover'
import DualCurrencyAmount from '@/components/currency/DualCurrencyAmount'
import DashboardTablePagination from '@/components/table/DashboardTablePagination'
import TableEmptyStateRow from '@/components/table/TableEmptyStateRow'
import TableSkeletonRows from '@/components/table/TableSkeletonRows'
import ResponsiveDataTable from '@/components/tables/ResponsiveDataTable'
import EntityActionsMenu from '@/components/table/EntityActionsMenu'
import { formatDisplayDate } from '@/utils/afghanDate'
import { formatContractDuration } from '@/utils/contractDuration'
import { hasAgencyServices } from '@/libs/appMode'

import ContractStatsCards from './ContractStatsCards'
import ContractDetailModal from './ContractDetailModal'
import ContractPrintModal from './ContractPrintModal'
import GraphicDesignContractPrintModal from './GraphicDesignContractPrintModal'
import tableStyles from '@core/styles/table.module.css'

const EMPTY_DATA = {
  contracts: [],
  totalCount: 0,
  baseCurrency: 'AFN',
  summary: { totalCount: 0, totalValue: 0, customerCount: 0, vendorCount: 0 }
}

const agencyServicesEnabled = hasAgencyServices()

const contractParty = contract => contract.client?.company_name || contract.vendor?.company_name || '—'

const CancelledContractsView = ({
  locale,
  dictionary,
  workspaceDictionary = {},
  setup,
  permissions = {},
  serviceDictionaries = {}
}) => {
  const [data, setData] = useState(EMPTY_DATA)
  const [searchInput, setSearchInput] = useState('')
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(0)
  const [rowsPerPage, setRowsPerPage] = useState(10)
  const [loading, setLoading] = useState(true)
  const [fromDate, setFromDate] = useState('')
  const [toDate, setToDate] = useState('')
  const [detailTarget, setDetailTarget] = useState(null)
  const [printTarget, setPrintTarget] = useState(null)

  useEffect(() => {
    const timeout = setTimeout(() => {
      setSearch(searchInput.trim())
      setPage(0)
    }, 350)

    return () => clearTimeout(timeout)
  }, [searchInput])

  const loadData = useCallback(async () => {
    setLoading(true)

    const result = await getContracts({
      page: page + 1,
      limit: rowsPerPage,
      search,
      statusFilter: 'CANCELLED',
      scope: 'ALL',
      fromDate,
      toDate,
      includeSummary: true,
      locale
    })

    if (result.success) setData(result.data)
    else toast.error(result.error || dictionary.messages.loadFailed)

    setLoading(false)
  }, [dictionary.messages.loadFailed, fromDate, locale, page, rowsPerPage, search, toDate])

  useEffect(() => {
    loadData()
  }, [loadData])

  const serviceLabel = contract =>
    (agencyServicesEnabled ? contract.service_type?.label : contract.contract_type?.label) ||
    workspaceDictionary.others ||
    dictionary.common.notAvailable

  const contractContext = contract => (contract.vendor_id ? 'OTHERS' : 'CUSTOMER')
  const canPrint = contract => (contract.vendor_id ? permissions.others?.canPrint : permissions.customer?.canPrint)
  const activeFilterCount = Number(Boolean(searchInput.trim())) + Number(Boolean(fromDate || toDate))

  const actions = contract => (
    <EntityActionsMenu
      locale={locale}
      actions={[
        { label: dictionary.actions.view, icon: 'tabler-eye', onClick: () => setDetailTarget(contract) },
        canPrint(contract) && {
          label: dictionary.actions.printDocument || 'Print Document',
          icon: 'tabler-printer',
          onClick: () => setPrintTarget(contract)
        }
      ]}
      moreActionsLabel={dictionary.table.actions}
    />
  )

  return (
    <div className='flex flex-col gap-4'>
      <ContractStatsCards
        summary={data.summary}
        locale={locale}
        currency={data.baseCurrency}
        dictionary={dictionary}
        variant='cancelled'
      />
      <Card className='overflow-hidden rounded-2xl border border-divider/80 shadow-sm'>
        <CardContent className='flex flex-wrap items-center justify-between gap-4'>
          <CustomTextField
            label={dictionary.filters.search}
            placeholder={dictionary.filters.searchPlaceholder}
            value={searchInput}
            onChange={event => setSearchInput(event.target.value)}
            className='is-full sm:is-[360px]'
            slotProps={{ input: { startAdornment: <i className='tabler-search' /> } }}
          />
          <TableFiltersPopover activeCount={activeFilterCount} locale={locale}>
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
                  setFromDate('')
                  setToDate('')
                  setPage(0)
                }}
              >
                {dictionary.filters.clear}
              </Button>
            )}
          </TableFiltersPopover>
        </CardContent>

        <ResponsiveDataTable
          mobileSurfaceClassName='rounded-xl border-divider/80 shadow-none'
          mobileRows={data.contracts}
          loading={loading}
          getMobileRowId={contract => contract.id}
          renderMobilePrimary={contract => (
            <div className='min-is-0'>
              <Typography variant='body2' className='truncate font-semibold text-primary'>
                {contract.contract_number}
              </Typography>
              <Typography variant='caption' color='text.secondary' className='block truncate'>
                {contract.title}
              </Typography>
            </div>
          )}
          renderMobileStatus={contract => (
            <Chip size='small' variant='tonal' color='error' label={contract.status?.label} />
          )}
          renderMobileActions={actions}
          mobileMetadata={[
            { id: 'party', label: dictionary.table.client, render: contractParty },
            {
              id: 'type',
              label: agencyServicesEnabled ? dictionary.filters.serviceType : dictionary.fields.contractType,
              render: serviceLabel
            },
            {
              id: 'duration',
              label: dictionary.table.serviceDuration,
              render: contract =>
                formatContractDuration(contract.duration_option, contract.contract_duration, locale) || '—'
            },
            {
              id: 'endDate',
              label: dictionary.table.endRemaining,
              render: contract => formatDisplayDate(contract.end_date, locale)
            }
          ]}
          emptyState={{
            icon: 'tabler-file-off',
            title: workspaceDictionary.noCancelledTitle || workspaceDictionary.cancelled || 'Cancelled Contracts',
            description: workspaceDictionary.noCancelledDescription || dictionary.empty.description
          }}
        >
          <div className='no-scrollbar overflow-x-auto scroll-smooth'>
            <table className={tableStyles.table}>
              <thead>
                <tr>
                  <th>{dictionary.table.contract}</th>
                  <th>{dictionary.table.client}</th>
                  <th>{agencyServicesEnabled ? dictionary.filters.serviceType : dictionary.fields.contractType}</th>
                  <th>{dictionary.table.serviceDuration}</th>
                  <th>{dictionary.table.endRemaining}</th>
                  <th className='text-end'>{dictionary.table.amount}</th>
                  <th>{dictionary.table.status}</th>
                  <th className='text-end'>{dictionary.table.actions}</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <TableSkeletonRows columns={8} />
                ) : data.contracts.length === 0 ? (
                  <TableEmptyStateRow
                    colSpan={8}
                    icon='tabler-file-off'
                    title={
                      workspaceDictionary.noCancelledTitle || workspaceDictionary.cancelled || 'Cancelled Contracts'
                    }
                    description={workspaceDictionary.noCancelledDescription || dictionary.empty.description}
                  />
                ) : (
                  data.contracts.map(contract => (
                    <tr key={contract.id}>
                      <td>
                        <div className='flex min-is-[210px] items-center gap-3'>
                          <span className='flex size-9 shrink-0 items-center justify-center rounded bg-primaryLighter text-primary'>
                            <i className='tabler-file-certificate' />
                          </span>
                          <div className='min-is-0'>
                            <Typography variant='body2' className='whitespace-nowrap font-semibold text-textPrimary'>
                              {contract.contract_number}
                            </Typography>
                            <Typography
                              variant='caption'
                              color='text.secondary'
                              className='block max-is-[220px] truncate'
                            >
                              {contract.title}
                            </Typography>
                          </div>
                        </div>
                      </td>
                      <td>
                        <Typography variant='body2' className='whitespace-nowrap font-medium'>
                          {contractParty(contract)}
                        </Typography>
                      </td>
                      <td>
                        <Chip size='small' variant='tonal' color='info' label={serviceLabel(contract)} />
                      </td>
                      <td className='flex items-center gap-2 whitespace-nowrap'>
                        <Typography variant='body2'>{contract.contract_type?.label || '—'}</Typography>
                        <Typography variant='caption' color='text.secondary'>
                          {formatContractDuration(contract.duration_option, contract.contract_duration, locale) || '—'}
                        </Typography>
                      </td>
                      <td>{formatDisplayDate(contract.end_date, locale)}</td>
                      <td className='whitespace-nowrap text-end'>
                        <DualCurrencyAmount
                          amount={contract.total_amount}
                          amountBase={contract.amount_base}
                          currency={contract.currency}
                          exchangeRate={contract.exchange_rate}
                          locale={locale}
                          className='items-end'
                        />
                      </td>
                      <td>
                        <Chip size='small' variant='tonal' color='error' label={contract.status?.label} />
                      </td>
                      <td className='text-end'>{actions(contract)}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </ResponsiveDataTable>
        <DashboardTablePagination
          count={data.totalCount}
          page={page}
          rowsPerPage={rowsPerPage}
          rowsPerPageLabel={dictionary.pagination.rowsPerPage}
          ofLabel={dictionary.pagination.of}
          onPageChange={(_, value) => setPage(value)}
          onRowsPerPageChange={event => {
            setRowsPerPage(Number(event.target.value))
            setPage(0)
          }}
        />
        <ContractDetailModal
          open={Boolean(detailTarget)}
          contractId={detailTarget?.id}
          locale={locale}
          baseCurrency={data.baseCurrency}
          dictionary={dictionary}
          canUpdate={false}
          contractContext={detailTarget ? contractContext(detailTarget) : 'CUSTOMER'}
          onClose={() => setDetailTarget(null)}
        />
        {printTarget?.service_type?.value === 'GRAPHIC_DESIGN' ? (
          <GraphicDesignContractPrintModal
            open={Boolean(printTarget)}
            contractId={printTarget.id}
            setup={setup}
            locale={locale}
            dictionary={dictionary}
            technicalDictionary={serviceDictionaries.graphic}
            onClose={() => setPrintTarget(null)}
          />
        ) : (
          <ContractPrintModal
            open={Boolean(printTarget)}
            contractId={printTarget?.id}
            setup={setup}
            locale={locale}
            dictionary={dictionary}
            other={Boolean(printTarget?.vendor_id)}
            onClose={() => setPrintTarget(null)}
          />
        )}
      </Card>
    </div>
  )
}

export default CancelledContractsView
