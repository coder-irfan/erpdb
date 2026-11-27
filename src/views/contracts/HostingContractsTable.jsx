'use client'

import Chip from '@mui/material/Chip'
import Tooltip from '@mui/material/Tooltip'
import Typography from '@mui/material/Typography'

import DualCurrencyAmount from '@/components/currency/DualCurrencyAmount'
import DashboardTablePagination from '@/components/table/DashboardTablePagination'
import EntityActionsMenu from '@/components/table/EntityActionsMenu'
import TableDateRange from '@/components/table/TableDateRange'
import TableEmptyStateRow from '@/components/table/TableEmptyStateRow'
import TableSkeletonRows from '@/components/table/TableSkeletonRows'
import ResponsiveDataTable from '@/components/tables/ResponsiveDataTable'
import { formatDisplayDate } from '@/utils/afghanDate'
import { parseHostingContractMetadata } from '@/utils/hostingContractMetadata'

import tableStyles from '@core/styles/table.module.css'

const colors = {
  ACTIVE: 'success',
  DRAFT: 'secondary',
  PENDING: 'warning',
  EXPIRED: 'error',
  TERMINATED: 'error',
  CANCELLED: 'error'
}

const expirationTone = days => {
  if (days <= 7) return 'error'
  if (days <= 31) return 'warning'

  return null
}

const hasEndDatePassed = endDate => {
  if (!endDate) return false

  const date = new Date(endDate)

  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) < new Date().toISOString().slice(0, 10)
}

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
  onRenew,
  onDelete,
  onStatusChange,
  onAdd
}) => {
  const statusOptions = contract => {
    if (!canChangeStatus) return []

    const actionLabels = {
      ACTIVE: dictionary.actions.markActive,
      CANCELLED: dictionary.actions.cancelContract,
      EXPIRED: dictionary.actions.markExpired,
      TERMINATED: dictionary.actions.terminateContract
    }

    const allowedStatuses =
      contract.status?.value === 'DRAFT'
        ? ['ACTIVE', 'CANCELLED']
        : contract.status?.value === 'ACTIVE'
          ? ['EXPIRED', 'TERMINATED'].filter(value => value !== 'EXPIRED' || hasEndDatePassed(contract.end_date))
          : []

    return data.statuses
      .filter(status => allowedStatuses.includes(status.value))
      .map(status => ({
        ...status,
        label: actionLabels[status.value] || status.label,
        skipConfirmation: status.value === 'TERMINATED'
      }))
  }

  const actions = contract => (
    <EntityActionsMenu
      locale={locale}
      actions={[
        { label: dictionary.actions.view, icon: 'tabler-eye', onClick: () => onView(contract) },
        canPrint && {
          label: dictionary.actions.printDocument,
          icon: 'tabler-printer',
          onClick: () => onPrint(contract)
        },
        canCreate &&
          ['ACTIVE', 'EXPIRED'].includes(contract.status?.value) &&
          !contract.renewed_contract && {
            label: dictionary.actions.renewContract || 'Renew Contract',
            icon: 'tabler-refresh',
            onClick: () => onRenew(contract)
          },
        canUpdate && { label: dictionary.actions.edit, icon: 'tabler-edit', onClick: () => onEdit(contract) },
        canDelete &&
          contract.can_delete && {
            label: dictionary.actions.delete,
            icon: 'tabler-trash',
            color: 'error',
            onClick: () => onDelete(contract)
          }
      ]}
      statusOptions={statusOptions(contract)}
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
        mobileSurfaceClassName='rounded-xl border-divider/80 shadow-none'
        mobileRows={data.contracts}
        loading={loading}
        getMobileRowId={row => row.id}
        onPrimaryClick={onView}
        renderMobilePrimary={contract => (
          <div>
            <Typography color='primary' className='font-bold'>
              {contract.contract_number}
            </Typography>
            <Typography variant='caption' color='text.secondary'>
              {contract.title}
            </Typography>
          </div>
        )}
        renderMobileStatus={contract => (
          <Chip
            size='small'
            variant='tonal'
            color={colors[contract.status.value] || 'default'}
            label={contract.status.label}
          />
        )}
        renderMobileActions={actions}
        mobileMetadata={[
          { id: 'client', label: h.client, render: row => row.client?.company_name || dictionary.common.notAvailable },
          {
            id: 'scope',
            label: h.scope,
            render: row => [...scope(row).hosting, ...scope(row).domains].join(', ') || '—'
          },
          { id: 'expiration', label: h.statusExpiration, render: row => formatDisplayDate(row.end_date, locale) }
        ]}
        emptyState={{
          icon: 'tabler-server',
          title: h.emptyTitle,
          description: h.emptyDescription,
          actionLabel: canCreate ? h.add : undefined,
          onAction: canCreate ? onAdd : undefined
        }}
      >
        <div className='no-scrollbar overflow-x-auto'>
          <table className={tableStyles.table}>
            <thead>
              <tr>
                <th>{h.contractTitleColumn}</th>
                <th>{h.client}</th>
                <th>{h.scope}</th>
                <th className='text-end'>{h.financials}</th>
                <th>{h.expiration || 'Expiration'}</th>
                <th>{dictionary.table.status || 'Status'}</th>
                <th className='text-end'>{dictionary.table.actions}</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <TableSkeletonRows columns={7} />
              ) : data.contracts.length === 0 ? (
                <TableEmptyStateRow
                  colSpan={7}
                  icon='tabler-server'
                  title={h.emptyTitle}
                  description={h.emptyDescription}
                  actionLabel={canCreate ? h.add : null}
                  onAction={canCreate ? onAdd : null}
                />
              ) : (
                data.contracts.map(contract => {
                  const contractScope = scope(contract)
                  const scopeItems = [...contractScope.hosting, ...contractScope.domains]
                  const expirationColor = expirationTone(contract.remaining_days)

                  const expirationLabel =
                    contract.remaining_days < 0
                      ? h.daysExpired.replace('{days}', Math.abs(contract.remaining_days))
                      : h.daysLeft.replace('{days}', contract.remaining_days)

                  return (
                    <tr key={contract.id}>
                      <td className='cursor-pointer' onClick={() => onView(contract)}>
                        <div className='flex min-is-[180px] items-start gap-3'>
                          <span className='flex size-9 shrink-0 items-center justify-center rounded-lg bg-primaryLighter text-primary'>
                            <i className='tabler-server text-xl' />
                          </span>
                          <div className='min-is-0'>
                            <Typography color='primary' className='truncate font-bold'>
                              {contract.contract_number}
                            </Typography>
                            <Typography variant='caption' color='text.secondary' className='block truncate'>
                              {contract.title}
                            </Typography>
                          </div>
                        </div>
                      </td>
                      <td>
                        <Typography variant='body2' className='font-medium'>
                          {contract.client?.company_name || dictionary.common.notAvailable}
                        </Typography>
                      </td>
                      <td>
                        {scopeItems.length ? (
                          <div className='flex max-w-[240px] flex-wrap gap-1'>
                            <Chip size='small' color='info' variant='tonal' label={scopeItems[0]} />
                            {scopeItems.length > 1 && (
                              <Chip size='small' variant='tonal' label={`+${scopeItems.length - 1}`} />
                            )}
                          </div>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td className='text-end'>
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
                        <Tooltip title={expirationLabel}>
                          <div className='inline-flex flex-col items-start gap-2'>
                            <TableDateRange
                              start={formatDisplayDate(contract.start_date, locale)}
                              end={formatDisplayDate(contract.end_date, locale)}
                              className='text-xs font-medium text-textPrimary'
                            />
                            {expirationColor && (
                              <Chip size='small' variant='tonal' color={expirationColor} label={expirationLabel} />
                            )}
                          </div>
                        </Tooltip>
                      </td>
                      <td>
                        <Chip
                          size='small'
                          variant='tonal'
                          color={colors[contract.status.value] || 'default'}
                          label={contract.status.label}
                        />
                      </td>
                      <td className='text-end'>{actions(contract)}</td>
                    </tr>
                  )
                })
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
        onPageChange={onPageChange}
        onRowsPerPageChange={onRowsPerPageChange}
      />
    </>
  )
}

export default HostingContractsTable
