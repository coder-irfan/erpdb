'use client'

import { useEffect, useState } from 'react'

import Button from '@mui/material/Button'
import Card from '@mui/material/Card'
import CardContent from '@mui/material/CardContent'
import Chip from '@mui/material/Chip'
import Skeleton from '@mui/material/Skeleton'
import Table from '@mui/material/Table'
import TableBody from '@mui/material/TableBody'
import TableCell from '@mui/material/TableCell'
import TableHead from '@mui/material/TableHead'
import TableRow from '@mui/material/TableRow'
import Typography from '@mui/material/Typography'

import TableEmptyStateRow from '@/components/table/TableEmptyStateRow'
import DualCurrencyAmount from '@/components/currency/DualCurrencyAmount'
import { useCurrency } from '@/contexts/CurrencyContext'

const EMPTY_DATA = {
  visitors: null,
  leads: null,
  clients: null
}

const KPI_CONFIG = [
  { key: 'visitors', icon: 'tabler-users', classes: 'bg-primaryLighter text-primary' },
  { key: 'leads', icon: 'tabler-target-arrow', classes: 'bg-secondaryLighter text-secondary' },
  { key: 'clients', icon: 'tabler-building-community', classes: 'bg-successLighter text-success' }
]

const StatusChip = ({ label }) => <Chip size='small' variant='tonal' label={label || '—'} />

const getStatusColor = status => {
  const value = status?.toUpperCase()

  if (['ACTIVE', 'COMPLETED', 'WON'].includes(value)) return 'success'
  if (['CHECKED_IN', 'NEW', 'CONTACTED'].includes(value)) return 'info'
  if (value === 'PROPOSAL_SENT') return 'warning'
  if (['INACTIVE', 'LOST'].includes(value)) return 'error'

  return 'secondary'
}

const SemanticStatusChip = ({ label, status, color }) => {
  if (!status && !color) return <StatusChip label={label} />

  return <Chip size='small' variant='tonal' color={color || getStatusColor(status)} label={label || '—'} />
}

const MiniSummaryTable = ({ title, columns, rows, loading, emptyLabel, emptyIcon, viewAllLabel, onViewAll }) => (
  <Card className='h-full overflow-hidden rounded-2xl border border-divider/80 shadow-sm'>
    <CardContent className='flex items-center justify-between gap-3 border-be border-divider px-5 pb-4 pt-5 sm:px-6'>
      <Typography variant='h6' className='font-bold tracking-[-0.015em]'>
        {title}
      </Typography>
      <Button
        size='small'
        variant='tonal'
        className='rounded-lg font-semibold'
        endIcon={<i className='tabler-arrow-right' />}
        onClick={onViewAll}
      >
        {viewAllLabel}
      </Button>
    </CardContent>
    <div className='hidden overflow-x-auto py-3 md:block'>
      <Table size='small' className='w-full table-fixed'>
        <TableHead>
          <TableRow>
            {columns.map(column => (
              <TableCell key={column} className='whitespace-nowrap text-xs font-semibold'>
                <div className='truncate' title={column}>
                  {column}
                </div>
              </TableCell>
            ))}
          </TableRow>
        </TableHead>
        <TableBody>
          {loading ? (
            Array.from({ length: 10 }, (_, rowIndex) => (
              <TableRow key={rowIndex}>
                {columns.map((column, index) => (
                  <TableCell key={column}>
                    <Skeleton
                      variant={index === columns.length - 1 ? 'rounded' : 'text'}
                      width={index === columns.length - 1 ? 70 : '90%'}
                      height={20}
                      animation='wave'
                    />
                  </TableCell>
                ))}
              </TableRow>
            ))
          ) : rows.length ? (
            rows.map(row => (
              <TableRow key={row.id} hover>
                {row.cells.map((cell, index) => (
                  <TableCell key={`${row.id}-${index}`} className='text-xs'>
                    <div className='truncate' title={typeof cell === 'string' ? cell : undefined}>
                      {cell}
                    </div>
                  </TableCell>
                ))}
              </TableRow>
            ))
          ) : (
            <TableEmptyStateRow colSpan={columns.length} icon={emptyIcon} title={emptyLabel} compact />
          )}
        </TableBody>
      </Table>
    </div>
    <div className='flex flex-col gap-3 px-3 py-4 md:hidden'>
      {loading ? (
        Array.from({ length: 10 }, (_, rowIndex) => (
          <div key={rowIndex} className='rounded-xl border border-divider/80 p-3'>
            {columns.map((column, index) => (
              <div key={column} className='flex items-center justify-between gap-3 py-1.5'>
                <Skeleton width='35%' height={18} animation='wave' />
                <Skeleton
                  variant={index === columns.length - 1 ? 'rounded' : 'text'}
                  width='45%'
                  height={20}
                  animation='wave'
                />
              </div>
            ))}
          </div>
        ))
      ) : rows.length ? (
        rows.map(row => (
          <div key={row.id} className='rounded-xl border border-divider/80 bg-backgroundPaper p-3 shadow-xs'>
            {columns.map((column, index) => (
              <div
                key={`${row.id}-${column}`}
                className='flex items-start justify-between gap-3 border-be border-divider/60 py-2 last:border-0'
              >
                <Typography variant='caption' color='text.secondary' className='shrink-0 font-semibold'>
                  {column}
                </Typography>
                <div
                  className='min-is-0 truncate text-end text-sm'
                  title={typeof row.cells[index] === 'string' ? row.cells[index] : undefined}
                >
                  {row.cells[index]}
                </div>
              </div>
            ))}
          </div>
        ))
      ) : (
        <div className='flex flex-col items-center gap-2 py-8 text-center text-textSecondary'>
          <i className={`${emptyIcon} text-3xl`} />
          <Typography variant='body2'>{emptyLabel}</Typography>
        </div>
      )}
    </div>
  </Card>
)

const CrmOverview = ({ locale, currencyCode, dictionary, moduleDictionaries, permissions, onNavigate }) => {
  const { currentCurrency, formatCurrency } = useCurrency()
  const [data, setData] = useState(EMPTY_DATA)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const controller = new AbortController()

    const loadModule = async (enabled, endpoint) => {
      if (!enabled) return null

      const response = await fetch(endpoint, { cache: 'no-store', signal: controller.signal })
      const result = await response.json()

      return response.ok && result.success ? result.data : null
    }

    const loadOverview = async () => {
      setLoading(true)

      try {
        const [visitors, leads, clients] = await Promise.all([
          loadModule(permissions.visitors.read, `/api/crm/visitors?page=1&limit=10&date_range=ALL&locale=${locale}`),
          loadModule(permissions.leads.read, `/api/crm/leads?page=1&limit=10&view=table&locale=${locale}`),
          loadModule(permissions.clients.read, `/api/crm/clients?page=1&limit=10&locale=${locale}`)
        ])

        if (!controller.signal.aborted) setData({ visitors, leads, clients })
      } catch (error) {
        if (error.name !== 'AbortError') setData(EMPTY_DATA)
      } finally {
        if (!controller.signal.aborted) setLoading(false)
      }
    }

    loadOverview()

    return () => controller.abort()
  }, [locale, permissions.clients.read, permissions.leads.read, permissions.visitors.read])

  const kpiValues = {
    visitors: data.visitors?.totalCount || 0,
    leads: data.leads?.totalCount || 0,
    clients: data.clients?.totalCount || 0
  }

  const visitorRows = (data.visitors?.visitors || []).slice(0, 10).map(visitor => ({
    id: visitor.id,
    cells: [
      visitor.full_name,
      visitor.company_name || '—',
      <SemanticStatusChip
        key={`${visitor.id}-status`}
        label={moduleDictionaries.visitors.status[visitor.status] || visitor.status}
        status={visitor.status}
      />
    ]
  }))

  const leadRows = (data.leads?.leads || []).slice(0, 10).map(lead => ({
    id: lead.id,
    cells: [
      lead.contact_name || lead.title,
      <DualCurrencyAmount
        key={`${lead.id}-value`}
        amount={lead.estimated_value}
        amountBase={lead.amount_base}
        currency={lead.currency || currencyCode}
        exchangeRate={lead.exchange_rate}
        locale={locale}
      />,
      <SemanticStatusChip
        key={`${lead.id}-status`}
        label={lead.status?.label}
        status={lead.status?.value}
        color={lead.status?.color_code}
      />
    ]
  }))

  const clientRows = (data.clients?.clients || []).slice(0, 10).map(client => ({
    id: client.id,
    cells: [
      client.company_name,
      formatCurrency(
        currentCurrency === 'USD' ? client.total_revenue_usd : client.total_revenue,
        locale,
        currentCurrency
      ),
      <SemanticStatusChip
        key={`${client.id}-status`}
        label={moduleDictionaries.clients.status[client.status] || client.status}
        status={client.status}
      />
    ]
  }))

  const tableColumns = dictionary.columns

  return (
    <div className='flex flex-col gap-6'>
      <div
        data-tour='stats'
        className='no-scrollbar flex w-full snap-x items-center gap-4 overflow-x-auto pb-3 xl:grid xl:grid-cols-3 xl:overflow-visible xl:pb-0'
      >
        {KPI_CONFIG.filter(item => permissions[item.key].read).map(item => (
          <Card
            key={item.key}
            className='min-w-[300px] snap-start rounded-2xl border border-divider/80 shadow-sm xl:min-w-0'
          >
            <CardContent className='flex min-h-[124px] items-center justify-between gap-4 p-5'>
              <div className='min-is-0'>
                <Typography color='text.secondary' className='truncate text-sm font-semibold'>
                  {dictionary.kpis[item.key]}
                </Typography>
                <Typography className='kpi-value mt-2 truncate font-extrabold leading-none tracking-[-0.035em] text-textPrimary'>
                  {kpiValues[item.key]}
                </Typography>
              </div>
              <span className={`flex size-12 shrink-0 items-center justify-center rounded-xl ${item.classes}`}>
                <i className={`${item.icon} text-xl lg:text-2xl`} />
              </span>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className='grid grid-cols-1 gap-4 lg:grid-cols-2 xl:grid-cols-3'>
        {permissions.visitors.read && (
          <div className='h-full'>
            <MiniSummaryTable
              title={dictionary.tabs.visitors}
              columns={[tableColumns.name, tableColumns.company, tableColumns.status]}
              rows={visitorRows}
              loading={loading}
              emptyLabel={dictionary.noRecords}
              emptyIcon='tabler-users-minus'
              viewAllLabel={dictionary.viewAll}
              onViewAll={() => onNavigate('visitors')}
            />
          </div>
        )}
        {permissions.leads.read && (
          <div className='h-full'>
            <MiniSummaryTable
              title={dictionary.tabs.leads}
              columns={[tableColumns.name, tableColumns.estimatedValue, tableColumns.status]}
              rows={leadRows}
              loading={loading}
              emptyLabel={dictionary.noRecords}
              emptyIcon='tabler-target-off'
              viewAllLabel={dictionary.viewAll}
              onViewAll={() => onNavigate('leads')}
            />
          </div>
        )}
        {permissions.clients.read && (
          <div className='h-full lg:col-span-2 xl:col-span-1'>
            <MiniSummaryTable
              title={dictionary.tabs.clients}
              columns={[tableColumns.name, tableColumns.totalRevenue, tableColumns.status]}
              rows={clientRows}
              loading={loading}
              emptyLabel={dictionary.noRecords}
              emptyIcon='tabler-building-off'
              viewAllLabel={dictionary.viewAll}
              onViewAll={() => onNavigate('clients')}
            />
          </div>
        )}
      </div>
    </div>
  )
}

export default CrmOverview
