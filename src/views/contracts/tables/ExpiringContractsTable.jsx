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
import { parseDatabaseContractMetadata } from '@/utils/databaseContractMetadata'
import { parseGraphicDesignContractMetadata } from '@/utils/graphicDesignContractMetadata'
import { parseHostingContractMetadata } from '@/utils/hostingContractMetadata'
import { parseWebsiteContractMetadata } from '@/utils/websiteContractMetadata'

import tableStyles from '@core/styles/table.module.css'

const STATUS_COLORS = { ACTIVE: 'success', DRAFT: 'secondary', PENDING: 'warning', EXPIRED: 'error', TERMINATED: 'error' }
const SERVICE_COLORS = { WEBSITE_DEVELOPMENT: 'info', HOSTING_DOMAIN: 'warning', DATABASE: 'success', GRAPHIC_DESIGN: 'secondary', OTHER: 'default' }

const metadataSummary = (contract, labels) => {
  const type = contract.service_type?.value

  if (type === 'WEBSITE_DEVELOPMENT') {
    const metadata = parseWebsiteContractMetadata(contract.service_metadata)

    return metadata.pageCount ? labels.pages.replace('{count}', metadata.pageCount) : metadata.domain
  }

  if (type === 'DATABASE') {
    const metadata = parseDatabaseContractMetadata(contract.service_metadata)

    return metadata.pageCount ? labels.views.replace('{count}', metadata.pageCount) : metadata.technologies.slice(0, 2).join(', ')
  }

  if (type === 'HOSTING_DOMAIN') {
    const metadata = parseHostingContractMetadata(contract.service_metadata)

    return labels.hostingDomainsSummary
      .replace('{hosting}', metadata.hostingItems.length)
      .replace('{domains}', metadata.domainItems.length)
  }

  if (type === 'GRAPHIC_DESIGN') {
    return labels.deliverablesSummary.replace(
      '{count}',
      parseGraphicDesignContractMetadata(contract.service_metadata).designItems.length
    )
  }

  return ''
}

const ExpiringContractsTable = ({
  data,
  loading,
  statusUpdating,
  page,
  rowsPerPage,
  locale,
  dictionary,
  expiringDictionary: e,
  canChangeStatus,
  canPrint,
  onPageChange,
  onRowsPerPageChange,
  onView,
  onPrint,
  onStatusChange
}) => {
  const urgency = contract =>
    contract.remaining_days < 0
      ? { color: 'error', label: e.expired }
      : contract.remaining_days === 0
        ? { color: 'error', label: e.expiresToday }
        : { color: contract.remaining_days <= 7 ? 'error' : 'warning', label: e.daysLeft.replace('{days}', contract.remaining_days) }

  const actions = contract => (
    <EntityActionsMenu
      locale={locale}
      actions={[
        { label: dictionary.actions.view, icon: 'tabler-eye', onClick: () => onView(contract) },
        canPrint && { label: dictionary.actions.printDocument, icon: 'tabler-printer', onClick: () => onPrint(contract) }
      ]}
      statusOptions={canChangeStatus ? data.statuses.map(status => ({ ...status, skipConfirmation: status.value === 'TERMINATED' })) : []}
      currentStatus={contract.status_id}
      statusDisabled={statusUpdating === contract.id}
      changeStatusLabel={e.changeStatusRenew}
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
        renderMobileStatus={contract => <Chip size='small' variant='tonal' color={urgency(contract).color} label={urgency(contract).label} />}
        renderMobileActions={actions}
        mobileMetadata={[
          { id: 'client', label: e.client, render: row => row.client.company_name },
          { id: 'service', label: e.serviceType, render: row => row.service_type?.label || e.otherService },
          { id: 'expiration', label: e.expiration, render: row => formatDisplayDate(row.end_date, locale) },
          { id: 'renewal', label: e.renewalTerms, render: row => row.duration_option?.label || e.notAvailable }
        ]}
        emptyState={{ icon: 'tabler-calendar-check', title: e.emptyTitle, description: e.emptyDescription }}
      >
        <div className='no-scrollbar overflow-x-auto'>
          <table className={tableStyles.table}>
            <thead><tr><th>{e.contractTitle}</th><th>{e.client}</th><th className='text-end'>{e.financials}</th><th>{e.expirationDays}</th><th>{e.renewalTerms}</th><th>{e.status}</th><th className='text-end'>{dictionary.table.actions}</th></tr></thead>
            <tbody>{loading ? <TableSkeletonRows columns={7} /> : data.contracts.length === 0 ? <TableEmptyStateRow colSpan={7} icon='tabler-calendar-check' title={e.emptyTitle} description={e.emptyDescription} /> : data.contracts.map(contract => {
              const urgencyBadge = urgency(contract)

              return <tr key={contract.id}>
                <td className='cursor-pointer' onClick={() => onView(contract)}><Typography color='primary' className='font-semibold'>{contract.title}</Typography><Typography variant='caption' color='text.secondary'>{contract.contract_number}</Typography><div className='mt-1 flex items-center gap-1'><Chip size='small' variant='tonal' color={SERVICE_COLORS[contract.service_type?.value] || 'default'} label={contract.service_type?.label || e.otherService} />{metadataSummary(contract, e) && <Typography variant='caption' color='text.secondary'>{metadataSummary(contract, e)}</Typography>}</div></td>
                <td><Typography variant='body2' className='font-medium'>{contract.client.company_name}</Typography><Typography variant='caption' color='text.secondary'>{contract.client.primary_contact_name || contract.client.email}</Typography></td>
                <td className='text-end'><DualCurrencyAmount amount={contract.total_amount} amountBase={contract.amount_base} currency={contract.currency} exchangeRate={contract.exchange_rate} locale={locale} className='items-end' /></td>
                <td><Typography variant='body2' className='whitespace-nowrap'>{formatDisplayDate(contract.end_date, locale)}</Typography><Chip className='mt-1' size='small' variant='tonal' color={urgencyBadge.color} icon={<i className={contract.remaining_days < 0 ? 'tabler-alert-triangle' : 'tabler-clock'} />} label={urgencyBadge.label} /></td>
                <td><Typography variant='body2'>{contract.duration_option?.label || e.notAvailable}</Typography><Typography variant='caption' color='text.secondary'>{contract.auto_renew ? e.autoRenew : e.manualRenewal}</Typography></td>
                <td><Chip size='small' variant='tonal' color={STATUS_COLORS[contract.status.value] || 'default'} label={contract.status.label} /></td>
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

export default ExpiringContractsTable
