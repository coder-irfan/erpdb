'use client'

import { Icon } from '@iconify/react'
import Chip from '@mui/material/Chip'
import Tooltip from '@mui/material/Tooltip'
import Typography from '@mui/material/Typography'

import DualCurrencyAmount from '@/components/currency/DualCurrencyAmount'
import DashboardTablePagination from '@/components/table/DashboardTablePagination'
import EntityActionsMenu from '@/components/table/EntityActionsMenu'
import TableEmptyStateRow from '@/components/table/TableEmptyStateRow'
import TableSkeletonRows from '@/components/table/TableSkeletonRows'
import ResponsiveDataTable from '@/components/tables/ResponsiveDataTable'
import { formatDisplayDate } from '@/utils/afghanDate'
import {
  DESIGN_TOOL_ICONS,
  parseGraphicDesignContractMetadata
} from '@/utils/graphicDesignContractMetadata'

import tableStyles from '@core/styles/table.module.css'

const colors = { ACTIVE: 'success', DRAFT: 'secondary', PENDING: 'warning', EXPIRED: 'error', TERMINATED: 'error' }

const GraphicDesignContractsTable = ({
  data,
  loading,
  statusUpdating,
  page,
  rowsPerPage,
  locale,
  dictionary,
  graphicDictionary: g,
  deliverableLabels,
  canCreate,
  canUpdate,
  canChangeStatus,
  canDelete,
  canPrint,
  onPageChange,
  onRowsPerPageChange,
  onView,
  onPrint,
  onEdit,
  onDelete,
  onStatusChange,
  onAdd
}) => {
  const actions = contract => (
    <EntityActionsMenu
      locale={locale}
      actions={[
        { label: dictionary.actions.view, icon: 'tabler-eye', onClick: () => onView(contract) },
        canPrint && { label: dictionary.actions.printDocument, icon: 'tabler-printer', onClick: () => onPrint(contract) },
        canUpdate && { label: dictionary.actions.edit, icon: 'tabler-edit', onClick: () => onEdit(contract) },
        canDelete && { label: dictionary.actions.delete, icon: 'tabler-trash', color: 'error', onClick: () => onDelete(contract) }
      ]}
      statusOptions={canChangeStatus ? data.statuses.map(status => ({ ...status, skipConfirmation: status.value === 'TERMINATED' })) : []}
      currentStatus={contract.status_id}
      statusDisabled={statusUpdating === contract.id}
      changeStatusLabel={dictionary.actions.changeStatus}
      moreActionsLabel={dictionary.table.actions}
      onStatusChange={statusId => onStatusChange(contract, statusId)}
    />
  )

  return (
    <>
      <ResponsiveDataTable
        mobileRows={data.contracts}
        loading={loading}
        getMobileRowId={row => row.id}
        onPrimaryClick={onView}
        renderMobilePrimary={contract => <div><Typography color='primary' className='font-semibold'>{contract.title}</Typography><Typography variant='caption'>{contract.contract_number}</Typography></div>}
        renderMobileStatus={contract => <Chip size='small' variant='tonal' color={colors[contract.status.value] || 'default'} label={contract.status.label} />}
        renderMobileActions={actions}
        mobileMetadata={[
          { id: 'client', label: g.client, render: row => row.client.company_name },
          { id: 'deliverables', label: g.scopeDeliverables, render: row => parseGraphicDesignContractMetadata(row.service_metadata).designItems.map(item => `${item.quantity}× ${deliverableLabels[item.deliverableId] || g.deliverable}`).join(', ') || '—' },
          { id: 'expiration', label: g.statusExpiration, render: row => formatDisplayDate(row.end_date, locale) }
        ]}
        emptyState={{ icon: 'tabler-palette', title: g.emptyTitle, description: g.emptyDescription, actionLabel: canCreate ? g.add : undefined, onAction: canCreate ? onAdd : undefined }}
      >
        <div className='no-scrollbar overflow-x-auto'>
          <table className={tableStyles.table}>
            <thead><tr><th>{g.contractTitleColumn}</th><th>{g.client}</th><th>{g.scopeDeliverables}</th><th>{g.designTools}</th><th className='text-end'>{g.financials}</th><th>{g.statusExpiration}</th><th className='text-end'>{dictionary.table.actions}</th></tr></thead>
            <tbody>{loading ? <TableSkeletonRows columns={7} /> : data.contracts.length === 0 ? <TableEmptyStateRow colSpan={7} icon='tabler-palette' title={g.emptyTitle} description={g.emptyDescription} actionLabel={canCreate ? g.add : null} onAction={canCreate ? onAdd : null} /> : data.contracts.map(contract => {
              const metadata = parseGraphicDesignContractMetadata(contract.service_metadata)

              return <tr key={contract.id}>
                <td className='cursor-pointer' onClick={() => onView(contract)}><Typography color='primary' className='font-semibold'>{contract.title}</Typography><Typography variant='caption' color='text.secondary'>{contract.contract_number}</Typography></td>
                <td><Typography variant='body2' className='font-medium'>{contract.client.company_name}</Typography><Typography variant='caption' color='text.secondary'>{contract.client.primary_contact_name || contract.client.email}</Typography></td>
                <td><div className='flex max-w-[330px] flex-wrap gap-1'>{metadata.designItems.map((item, index) => <Chip key={`${item.deliverableId}-${index}`} size='small' variant='tonal' color='secondary' label={`${item.quantity}× ${deliverableLabels[item.deliverableId] || g.deliverable}`} />)}</div></td>
                <td><div className='flex flex-wrap gap-1'>{metadata.designTools.length ? metadata.designTools.map(tool => <Tooltip key={tool} title={tool}><span className='flex size-7 items-center justify-center rounded bg-actionHover'><Icon icon={DESIGN_TOOL_ICONS[tool] || 'tabler:palette'} className='text-lg' /></span></Tooltip>) : '—'}</div></td>
                <td className='text-end'><DualCurrencyAmount amount={contract.total_amount} amountBase={contract.amount_base} currency={contract.currency} exchangeRate={contract.exchange_rate} locale={locale} className='items-end' /></td>
                <td><Chip size='small' variant='tonal' color={colors[contract.status.value] || 'default'} label={contract.status.label} /><Typography variant='caption' className='mt-1 block whitespace-nowrap' color={contract.remaining_days <= 30 ? 'warning.main' : 'text.secondary'}>{formatDisplayDate(contract.end_date, locale)} · {contract.remaining_days < 0 ? g.daysExpired.replace('{days}', Math.abs(contract.remaining_days)) : g.daysLeft.replace('{days}', contract.remaining_days)}</Typography></td>
                <td className='text-end'>{actions(contract)}</td>
              </tr>
            })}</tbody>
          </table>
        </div>
      </ResponsiveDataTable>
      <DashboardTablePagination count={data.totalCount} page={page} rowsPerPage={rowsPerPage} rowsPerPageLabel={dictionary.pagination.rowsPerPage} ofLabel={dictionary.pagination.of} onPageChange={onPageChange} onRowsPerPageChange={onRowsPerPageChange} />
    </>
  )
}

export default GraphicDesignContractsTable
