'use client'

import Chip from '@mui/material/Chip'
import Typography from '@mui/material/Typography'

import DualCurrencyAmount from '@/components/currency/DualCurrencyAmount'
import DashboardTablePagination from '@/components/table/DashboardTablePagination'
import EntityActionsMenu from '@/components/table/EntityActionsMenu'
import TableEmptyStateRow from '@/components/table/TableEmptyStateRow'
import TableSkeletonRows from '@/components/table/TableSkeletonRows'
import ResponsiveDataTable from '@/components/tables/ResponsiveDataTable'
import { formatDisplayDate } from '@/utils/afghanDate'
import { parseHostingContractMetadata } from '@/utils/hostingContractMetadata'

import tableStyles from '@core/styles/table.module.css'

const colors = { ACTIVE: 'success', DRAFT: 'secondary', PENDING: 'warning', EXPIRED: 'error', TERMINATED: 'error' }

const HostingContractsTable = ({
  data,
  loading,
  statusUpdating,
  page,
  rowsPerPage,
  locale,
  dictionary,
  hostingDictionary: h,
  planLabels,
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

  const scope = contract => {
    const metadata = parseHostingContractMetadata(contract.service_metadata)
    const hosting = metadata.hostingItems.map(item => `${item.quantity}× ${planLabels[item.planId] || h.hostingPlan}`)
    const domains = metadata.domainItems.map(item => `${item.domainName}${item.tld}`)

    return { hosting, domains }
  }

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
          { id: 'client', label: h.client, render: row => row.client.company_name },
          { id: 'scope', label: h.scope, render: row => [...scope(row).hosting, ...scope(row).domains].join(', ') || '—' },
          { id: 'expiration', label: h.statusExpiration, render: row => formatDisplayDate(row.end_date, locale) }
        ]}
        emptyState={{ icon: 'tabler-server', title: h.emptyTitle, description: h.emptyDescription, actionLabel: canCreate ? h.add : undefined, onAction: canCreate ? onAdd : undefined }}
      >
        <div className='no-scrollbar overflow-x-auto'>
          <table className={tableStyles.table}>
            <thead><tr><th>{h.contractTitleColumn}</th><th>{h.client}</th><th>{h.scope}</th><th className='text-end'>{h.financials}</th><th>{h.statusExpiration}</th><th className='text-end'>{dictionary.table.actions}</th></tr></thead>
            <tbody>
              {loading ? <TableSkeletonRows columns={6} /> : data.contracts.length === 0 ? (
                <TableEmptyStateRow colSpan={6} icon='tabler-server' title={h.emptyTitle} description={h.emptyDescription} actionLabel={canCreate ? h.add : null} onAction={canCreate ? onAdd : null} />
              ) : data.contracts.map(contract => {
                const contractScope = scope(contract)

                return <tr key={contract.id}>
                  <td className='cursor-pointer' onClick={() => onView(contract)}><Typography color='primary' className='font-semibold'>{contract.title}</Typography><Typography variant='caption' color='text.secondary'>{contract.contract_number}</Typography></td>
                  <td><Typography variant='body2' className='font-medium'>{contract.client.company_name}</Typography><Typography variant='caption' color='text.secondary'>{contract.client.primary_contact_name || contract.client.email}</Typography></td>
                  <td><div className='flex max-w-[340px] flex-wrap gap-1'>{contractScope.hosting.map(value => <Chip key={value} size='small' color='info' variant='tonal' label={value} />)}{contractScope.domains.map(value => <Chip key={value} size='small' color='secondary' variant='tonal' label={value} />)}{!contractScope.hosting.length && !contractScope.domains.length && '—'}</div></td>
                  <td className='text-end'><DualCurrencyAmount amount={contract.total_amount} amountBase={contract.amount_base} currency={contract.currency} exchangeRate={contract.exchange_rate} locale={locale} className='items-end' /></td>
                  <td><Chip size='small' variant='tonal' color={colors[contract.status.value] || 'default'} label={contract.status.label} /><Typography variant='caption' className='mt-1 block whitespace-nowrap' color={contract.remaining_days <= 30 ? 'warning.main' : 'text.secondary'}>{formatDisplayDate(contract.end_date, locale)} · {contract.remaining_days < 0 ? h.daysExpired.replace('{days}', Math.abs(contract.remaining_days)) : h.daysLeft.replace('{days}', contract.remaining_days)}</Typography></td>
                  <td className='text-end'>{actions(contract)}</td>
                </tr>
              })}
            </tbody>
          </table>
        </div>
      </ResponsiveDataTable>
      <DashboardTablePagination count={data.totalCount} page={page} rowsPerPage={rowsPerPage} rowsPerPageLabel={dictionary.pagination.rowsPerPage} ofLabel={dictionary.pagination.of} onPageChange={onPageChange} onRowsPerPageChange={onRowsPerPageChange} />
    </>
  )
}

export default HostingContractsTable
