'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'

import Card from '@mui/material/Card'
import CardContent from '@mui/material/CardContent'
import Chip from '@mui/material/Chip'
import MenuItem from '@mui/material/MenuItem'
import Tooltip from '@mui/material/Tooltip'
import Typography from '@mui/material/Typography'
import { toast } from 'sonner'

import CustomTextField from '@core/components/mui/TextField'
import { getContracts } from '@/actions/contracts'
import DualCurrencyAmount from '@/components/currency/DualCurrencyAmount'
import DashboardTablePagination from '@/components/table/DashboardTablePagination'
import TableEmptyStateRow from '@/components/table/TableEmptyStateRow'
import TableFiltersPopover from '@/components/table/TableFiltersPopover'
import TableDateRange from '@/components/table/TableDateRange'
import TableSkeletonRows from '@/components/table/TableSkeletonRows'
import ResponsiveDataTable from '@/components/tables/ResponsiveDataTable'
import { hasAgencyServices } from '@/libs/appMode'
import { formatDisplayDate } from '@/utils/afghanDate'

import tableStyles from '@core/styles/table.module.css'

import ContractStatsCards from './ContractStatsCards'

const STATUS_COLORS = {
  ACTIVE: 'success',
  DRAFT: 'secondary',
  PENDING: 'warning',
  PENDING_APPROVAL: 'warning',
  PENDING_SIGNATURE: 'info',
  EXPIRED: 'error',
  TERMINATED: 'error',
  CANCELLED: 'error'
}

const SERVICE_COLORS = {
  WEBSITE_DEVELOPMENT: 'info',
  GRAPHIC_DESIGN: 'secondary',
  HOSTING_DOMAIN: 'warning',
  DATABASE: 'success',
  OTHERS: 'primary'
}

const EMPTY_SUMMARY = {
  activeCount: 0,
  activeValue: 0,
  expiringCount: 0,
  expiringValue: 0,
  monthlyActiveRevenue: 0,
  draftCount: 0,
  totalCount: 0,
  totalValue: 0
}

const agencyServicesEnabled = hasAgencyServices()

const ContractsOverview = ({ locale, dictionary, permissions }) => {
  const [rows, setRows] = useState([])
  const [summary, setSummary] = useState(EMPTY_SUMMARY)
  const [loading, setLoading] = useState(true)
  const [searchInput, setSearchInput] = useState('')
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('ALL')
  const [serviceFilter, setServiceFilter] = useState('')
  const [page, setPage] = useState(0)
  const [rowsPerPage, setRowsPerPage] = useState(10)

  const load = useCallback(async () => {
    setLoading(true)

    const loadScope = async scope => {
      const first = await getContracts({ page: 1, limit: 100, scope, includeSummary: true, locale })

      if (!first.success || first.data.totalPages <= 1) return first

      const remaining = await Promise.all(
        Array.from({ length: first.data.totalPages - 1 }, (_, index) =>
          getContracts({ page: index + 2, limit: 100, scope, includeSummary: false, locale })
        )
      )

      const failedPage = remaining.find(result => !result.success)

      if (failedPage) return failedPage

      return {
        ...first,
        data: {
          ...first.data,
          contracts: [first, ...remaining].flatMap(result => result.data.contracts)
        }
      }
    }

    const requests = []

    if (permissions.customer.read) requests.push(loadScope('CUSTOMER'))
    if (permissions.others.read) requests.push(loadScope('OTHERS'))

    const results = await Promise.all(requests)
    const failed = results.find(result => !result.success)

    if (failed) toast.error(failed.error || dictionary.messages.loadFailed)

    const successfulResults = results.filter(result => result.success)

    setRows(
      successfulResults
        .flatMap(result => result.data.contracts)
        .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
    )
    setSummary(
      successfulResults.reduce(
        (total, result) => {
          const scopeSummary = result.data.summary || EMPTY_SUMMARY

          return Object.fromEntries(
            Object.keys(EMPTY_SUMMARY).map(key => [key, total[key] + Number(scopeSummary[key] || 0)])
          )
        },
        { ...EMPTY_SUMMARY }
      )
    )
    setLoading(false)
  }, [dictionary.messages.loadFailed, locale, permissions.customer.read, permissions.others.read])

  useEffect(() => {
    load()
  }, [load])

  useEffect(() => {
    const timeout = setTimeout(() => {
      setSearch(searchInput.trim().toLowerCase())
      setPage(0)
    }, 350)

    return () => clearTimeout(timeout)
  }, [searchInput])

  const serviceOptions = useMemo(
    () =>
      Array.from(
        new Map(
          rows
            .map(contract => contract.service_type || contract.contract_type)
            .filter(Boolean)
            .map(service => [service.id, service])
        ).values()
      ),
    [rows]
  )

  const statusOptions = useMemo(
    () =>
      Array.from(
        new Map(
          rows
            .map(contract => contract.status)
            .filter(Boolean)
            .map(status => [status.value, status])
        ).values()
      ),
    [rows]
  )

  const filteredRows = useMemo(
    () =>
      rows.filter(contract => {
        const service = contract.service_type || contract.contract_type

        const matchesSearch =
          !search ||
          [
            contract.contract_number,
            contract.title,
            contract.client?.company_name,
            contract.vendor?.company_name,
            service?.label
          ]
            .filter(Boolean)
            .some(value => value.toLowerCase().includes(search))

        return (
          matchesSearch &&
          (statusFilter === 'ALL' || contract.status?.value === statusFilter) &&
          (!serviceFilter || service?.id === serviceFilter)
        )
      }),
    [rows, search, serviceFilter, statusFilter]
  )

  const paginatedRows = useMemo(
    () => filteredRows.slice(page * rowsPerPage, (page + 1) * rowsPerPage),
    [filteredRows, page, rowsPerPage]
  )

  useEffect(() => {
    const lastPage = Math.max(0, Math.ceil(filteredRows.length / rowsPerPage) - 1)

    setPage(currentPage => Math.min(currentPage, lastPage))
  }, [filteredRows.length, rowsPerPage])

  const activeFilterCount =
    Number(Boolean(searchInput.trim())) + Number(statusFilter !== 'ALL') + Number(Boolean(serviceFilter))

  const serviceColor = service => SERVICE_COLORS[service?.value] || 'primary'

  const remainingLabel = contract =>
    contract.remaining_days < 0
      ? dictionary.remaining.expired.replace('{days}', Math.abs(contract.remaining_days))
      : dictionary.remaining.days.replace('{days}', contract.remaining_days)

  const clearFilters = () => {
    setSearchInput('')
    setSearch('')
    setStatusFilter('ALL')
    setServiceFilter('')
    setPage(0)
  }

  return (
    <div className='flex flex-col gap-4'>
      <ContractStatsCards summary={summary} locale={locale} currency='AFN' dictionary={dictionary} variant='overview' />
      <Card className='overflow-hidden rounded-2xl border border-divider/80 shadow-sm'>
        <CardContent className='flex flex-col gap-4 border-be border-divider'>
          <div>
            <Typography variant='h5'>{dictionary.tabs.overview}</Typography>
          </div>
          <div className='flex w-full flex-col items-stretch gap-3 md:flex-row md:items-start md:justify-between'>
            <CustomTextField
              label={dictionary.filters.search}
              placeholder={dictionary.filters.searchPlaceholder}
              value={searchInput}
              onChange={event => setSearchInput(event.target.value)}
              className='is-full md:is-[320px]'
              slotProps={{ input: { startAdornment: <i className='tabler-search' /> } }}
            />
            <TableFiltersPopover activeCount={activeFilterCount} locale={locale} onReset={clearFilters}>
              <CustomTextField
                select
                label={dictionary.filters.status}
                value={statusFilter}
                onChange={event => {
                  setStatusFilter(event.target.value)
                  setPage(0)
                }}
              >
                <MenuItem value='ALL'>{dictionary.filters.allStatuses}</MenuItem>
                {statusOptions.map(status => (
                  <MenuItem key={status.value} value={status.value}>
                    {status.label}
                  </MenuItem>
                ))}
              </CustomTextField>
              <CustomTextField
                select
                label={agencyServicesEnabled ? dictionary.filters.serviceType : dictionary.fields.contractType}
                value={serviceFilter}
                onChange={event => {
                  setServiceFilter(event.target.value)
                  setPage(0)
                }}
              >
                <MenuItem value=''>
                  {agencyServicesEnabled ? dictionary.filters.allServices : dictionary.filters.allContractTypes}
                </MenuItem>
                {serviceOptions.map(service => (
                  <MenuItem key={service.id} value={service.id}>
                    {service.label}
                  </MenuItem>
                ))}
              </CustomTextField>
            </TableFiltersPopover>
          </div>
        </CardContent>
        <ResponsiveDataTable
          mobileSurfaceClassName='rounded-xl border-divider/80 shadow-none'
          mobileRows={paginatedRows}
          loading={loading}
          getMobileRowId={contract => contract.id}
          renderMobilePrimary={contract => (
            <div className='flex min-is-0 items-center gap-3'>
              <span className='flex size-9 shrink-0 items-center justify-center rounded-lg bg-primaryLighter text-primary'>
                <i className='tabler-file-certificate text-xl' />
              </span>
              <div className='min-is-0'>
                <Typography color='primary' className='truncate font-semibold'>
                  {contract.contract_number}
                </Typography>
                <Typography variant='caption' color='text.secondary' className='block truncate'>
                  {contract.title}
                </Typography>
              </div>
            </div>
          )}
          renderMobileStatus={contract => (
            <Chip
              size='small'
              variant='tonal'
              color={STATUS_COLORS[contract.status?.value] || 'default'}
              label={contract.status?.label || '-'}
            />
          )}
          mobileMetadata={[
            {
              id: 'client',
              label: dictionary.table.client,
              render: contract => contract.client?.company_name || contract.vendor?.company_name || '-'
            },
            {
              id: 'service-type',
              label: agencyServicesEnabled ? dictionary.filters.serviceType : dictionary.fields.contractType,
              render: contract => {
                const service = contract.service_type || contract.contract_type

                return <Chip size='small' variant='tonal' color={serviceColor(service)} label={service?.label || '-'} />
              }
            },
            {
              id: 'duration',
              label: dictionary.table.duration,
              render: contract => (
                <Tooltip title={remainingLabel(contract)}>
                  <TableDateRange
                    start={formatDisplayDate(contract.start_date, locale)}
                    end={formatDisplayDate(contract.end_date, locale)}
                    className='text-xs'
                  />
                </Tooltip>
              )
            },
            {
              id: 'amount',
              label: dictionary.table.amount,
              render: contract => (
                <DualCurrencyAmount
                  amount={contract.total_amount}
                  amountBase={contract.amount_base}
                  currency={contract.currency}
                  exchangeRate={contract.exchange_rate}
                  locale={locale}
                />
              )
            }
          ]}
          emptyState={{
            icon: 'tabler-file-off',
            title: dictionary.empty.title,
            description: dictionary.empty.description
          }}
        >
          <div className='no-scrollbar overflow-x-auto'>
            <table className={tableStyles.table}>
              <thead>
                <tr>
                  <th>{dictionary.table.contract}</th>
                  <th>{dictionary.table.client}</th>
                  <th>{agencyServicesEnabled ? dictionary.filters.serviceType : dictionary.fields.contractType}</th>
                  <th>{dictionary.table.duration}</th>
                  <th className='text-end'>{dictionary.table.amount}</th>
                  <th>{dictionary.table.status}</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <TableSkeletonRows columns={6} />
                ) : paginatedRows.length === 0 ? (
                  <TableEmptyStateRow
                    colSpan={6}
                    icon='tabler-file-off'
                    title={dictionary.empty.title}
                    description={dictionary.empty.description}
                  />
                ) : (
                  paginatedRows.map(contract => {
                    const service = contract.service_type || contract.contract_type

                    return (
                      <tr key={contract.id}>
                        <td>
                          <div className='flex min-is-[210px] items-center gap-3'>
                            <span className='flex size-9 shrink-0 items-center justify-center rounded-lg bg-primaryLighter text-primary'>
                              <i className='tabler-file-certificate text-xl' />
                            </span>
                            <div className='min-is-0'>
                              <Typography variant='body2' className='whitespace-nowrap font-semibold text-primary'>
                                {contract.contract_number}
                              </Typography>
                              <Tooltip title={contract.title}>
                                <Typography
                                  variant='caption'
                                  color='text.secondary'
                                  className='block max-is-[220px] truncate'
                                >
                                  {contract.title}
                                </Typography>
                              </Tooltip>
                            </div>
                          </div>
                        </td>
                        <td className='whitespace-nowrap'>
                          {contract.client?.company_name || contract.vendor?.company_name || '-'}
                        </td>
                        <td>
                          <Chip
                            size='small'
                            variant='tonal'
                            color={serviceColor(service)}
                            label={service?.label || '-'}
                          />
                        </td>
                        <td className='whitespace-nowrap'>
                          <Tooltip title={remainingLabel(contract)}>
                            <TableDateRange
                              start={formatDisplayDate(contract.start_date, locale)}
                              end={formatDisplayDate(contract.end_date, locale)}
                              className='text-xs'
                            />
                          </Tooltip>
                        </td>
                        <td className='text-end'>
                          <DualCurrencyAmount
                            amount={contract.total_amount}
                            amountBase={contract.amount_base}
                            currency={contract.currency}
                            exchangeRate={contract.exchange_rate}
                            locale={locale}
                          />
                        </td>
                        <td>
                          <Chip
                            size='small'
                            variant='tonal'
                            color={STATUS_COLORS[contract.status?.value] || 'default'}
                            label={contract.status?.label || '-'}
                          />
                        </td>
                      </tr>
                    )
                  })
                )}
              </tbody>
            </table>
          </div>
        </ResponsiveDataTable>
        <DashboardTablePagination
          count={filteredRows.length}
          page={page}
          rowsPerPage={rowsPerPage}
          rowsPerPageLabel={dictionary.pagination.rowsPerPage}
          ofLabel={dictionary.pagination.of}
          onPageChange={(_, nextPage) => setPage(nextPage)}
          onRowsPerPageChange={event => {
            setRowsPerPage(Number(event.target.value))
            setPage(0)
          }}
        />
      </Card>
    </div>
  )
}

export default ContractsOverview
