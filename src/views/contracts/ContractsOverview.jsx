'use client'

import { useCallback, useEffect, useState } from 'react'

import Card from '@mui/material/Card'
import CardContent from '@mui/material/CardContent'
import Chip from '@mui/material/Chip'
import Typography from '@mui/material/Typography'
import { toast } from 'sonner'

import { getContracts } from '@/actions/contracts'
import DualCurrencyAmount from '@/components/currency/DualCurrencyAmount'
import TableEmptyStateRow from '@/components/table/TableEmptyStateRow'
import TableSkeletonRows from '@/components/table/TableSkeletonRows'
import ResponsiveDataTable from '@/components/tables/ResponsiveDataTable'
import { formatDisplayDate } from '@/utils/afghanDate'

import tableStyles from '@core/styles/table.module.css'

import ContractStatsCards from './ContractStatsCards'

const STATUS_COLORS = { ACTIVE: 'success', DRAFT: 'secondary', PENDING: 'warning', PENDING_APPROVAL: 'warning', PENDING_SIGNATURE: 'info', EXPIRED: 'error', TERMINATED: 'error' }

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

const ContractsOverview = ({ locale, dictionary, permissions }) => {
  const [rows, setRows] = useState([])
  const [summary, setSummary] = useState(EMPTY_SUMMARY)
  const [loading, setLoading] = useState(true)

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

    setRows(successfulResults.flatMap(result => result.data.contracts).sort((a, b) => new Date(b.created_at) - new Date(a.created_at)))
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

  return (
    <div className='flex flex-col gap-4'>
      <ContractStatsCards
        summary={summary}
        locale={locale}
        currency='AFN'
        dictionary={dictionary}
        variant='overview'
      />
      <Card className='border border-divider/70 shadow-sm'>
      <CardContent className='border-be border-divider'>
        <Typography variant='h5'>{dictionary.tabs.overview}</Typography>
        <Typography variant='body2' color='text.secondary'>
          {dictionary.empty.overviewDescription || dictionary.empty.description}
        </Typography>
      </CardContent>
      <ResponsiveDataTable
        mobileRows={rows}
        loading={loading}
        getMobileRowId={contract => contract.id}
        renderMobilePrimary={contract => (
          <div className='min-is-0'>
            <Typography color='primary' className='font-semibold'>
              {contract.contract_number}
            </Typography>
            <Typography variant='caption' color='text.secondary' className='block truncate'>
              {contract.title}
            </Typography>
          </div>
        )}
        renderMobileStatus={contract => (
          <Chip
            size='small'
            variant='tonal'
            color={STATUS_COLORS[contract.status?.value] || 'default'}
            label={contract.status?.label || '—'}
          />
        )}
        mobileMetadata={[
          {
            id: 'client',
            label: dictionary.table.client,
            render: contract => contract.client?.company_name || contract.vendor?.company_name || '—'
          },
          {
            id: 'service-type',
            label: dictionary.filters.serviceType,
            render: contract => contract.service_type?.label || contract.contract_type?.label || '—'
          },
          {
            id: 'duration',
            label: dictionary.table.serviceDuration,
            render: contract => `${formatDisplayDate(contract.start_date, locale)} — ${formatDisplayDate(contract.end_date, locale)}`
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
              <th>{dictionary.filters.serviceType}</th>
              <th>{dictionary.table.serviceDuration}</th>
              <th className='text-end'>{dictionary.table.amount}</th>
              <th>{dictionary.table.status}</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <TableSkeletonRows columns={6} />
            ) : rows.length === 0 ? (
              <TableEmptyStateRow colSpan={6} icon='tabler-file-off' title={dictionary.empty.title} description={dictionary.empty.description} />
            ) : (
              rows.map(contract => (
                <tr key={contract.id}>
                  <td>
                    <Typography variant='body2' className='whitespace-nowrap font-semibold'>{contract.contract_number}</Typography>
                    <Typography variant='caption' color='text.secondary' className='block max-is-[220px] truncate'>{contract.title}</Typography>
                  </td>
                  <td className='whitespace-nowrap'>{contract.client?.company_name || contract.vendor?.company_name || '—'}</td>
                  <td className='whitespace-nowrap'>{contract.service_type?.label || contract.contract_type?.label || '—'}</td>
                  <td className='whitespace-nowrap'>{formatDisplayDate(contract.start_date, locale)} — {formatDisplayDate(contract.end_date, locale)}</td>
                  <td className='text-end'>
                    <DualCurrencyAmount amount={contract.total_amount} amountBase={contract.amount_base} currency={contract.currency} exchangeRate={contract.exchange_rate} locale={locale} />
                  </td>
                  <td><Chip size='small' variant='tonal' color={STATUS_COLORS[contract.status?.value] || 'default'} label={contract.status?.label || '—'} /></td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
      </ResponsiveDataTable>
      </Card>
    </div>
  )
}

export default ContractsOverview
