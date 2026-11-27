'use client'

import { Icon } from '@iconify/react'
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
import {
  DESIGN_TOOL_COLORS,
  DESIGN_TOOL_ICONS,
  parseGraphicDesignContractMetadata
} from '@/utils/graphicDesignContractMetadata'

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
          { id: 'client', label: g.client, render: row => row.client?.company_name || dictionary.common.notAvailable },
          {
            id: 'deliverables',
            label: g.scopeDeliverables,
            render: row =>
              parseGraphicDesignContractMetadata(row.service_metadata)
                .designItems.map(item => `${item.quantity}× ${deliverableLabels[item.deliverableId] || g.deliverable}`)
                .join(', ') || '—'
          },
          { id: 'expiration', label: g.statusExpiration, render: row => formatDisplayDate(row.end_date, locale) }
        ]}
        emptyState={{
          icon: 'tabler-palette',
          title: g.emptyTitle,
          description: g.emptyDescription,
          actionLabel: canCreate ? g.add : undefined,
          onAction: canCreate ? onAdd : undefined
        }}
      >
        <div className='no-scrollbar overflow-x-auto'>
          <table className={tableStyles.table}>
            <thead>
              <tr>
                <th>{g.contractTitleColumn}</th>
                <th>{g.client}</th>
                <th>{g.scopeDeliverables}</th>
                <th>{g.designTools}</th>
                <th className='text-end'>{g.financials}</th>
                <th>{g.expiration || 'Expiration'}</th>
                <th>{dictionary.table.status || 'Status'}</th>
                <th className='text-end'>{dictionary.table.actions}</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <TableSkeletonRows columns={8} />
              ) : data.contracts.length === 0 ? (
                <TableEmptyStateRow
                  colSpan={8}
                  icon='tabler-palette'
                  title={g.emptyTitle}
                  description={g.emptyDescription}
                  actionLabel={canCreate ? g.add : null}
                  onAction={canCreate ? onAdd : null}
                />
              ) : (
                data.contracts.map(contract => {
                  const metadata = parseGraphicDesignContractMetadata(contract.service_metadata)
                  const expirationColor = expirationTone(contract.remaining_days)

                  const expirationLabel =
                    contract.remaining_days < 0
                      ? g.daysExpired.replace('{days}', Math.abs(contract.remaining_days))
                      : g.daysLeft.replace('{days}', contract.remaining_days)

                  return (
                    <tr key={contract.id}>
                      <td className='cursor-pointer' onClick={() => onView(contract)}>
                        <div className='flex min-is-[180px] items-start gap-3'>
                          <span className='flex size-9 shrink-0 items-center justify-center rounded-lg bg-primaryLighter text-primary'>
                            <i className='tabler-file-certificate text-xl' />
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
                        <div className='flex max-w-[220px] flex-wrap gap-1'>
                          {metadata.designItems.slice(0, 1).map((item, index) => (
                            <Chip
                              key={`${item.deliverableId}-${index}`}
                              size='small'
                              variant='tonal'
                              color='secondary'
                              label={`${item.quantity}× ${deliverableLabels[item.deliverableId] || g.deliverable}`}
                            />
                          ))}
                          {metadata.designItems.length > 1 && (
                            <Chip size='small' variant='tonal' label={`+${metadata.designItems.length - 1}`} />
                          )}
                        </div>
                      </td>
                      <td>
                        <div className='flex flex-wrap gap-1'>
                          {metadata.designTools.length
                            ? metadata.designTools.slice(0, 3).map(tool => (
                                <Tooltip key={tool} title={tool}>
                                  <span className='flex size-7 items-center justify-center rounded bg-actionHover'>
                                    <Icon
                                      icon={DESIGN_TOOL_ICONS[tool] || 'tabler:palette'}
                                      className='text-lg'
                                      style={DESIGN_TOOL_COLORS[tool] ? { color: DESIGN_TOOL_COLORS[tool] } : undefined}
                                    />
                                  </span>
                                </Tooltip>
                              ))
                            : '—'}
                          {metadata.designTools.length > 3 && (
                            <Tooltip title={metadata.designTools.slice(3).join(', ')}>
                              <span className='flex size-7 items-center justify-center rounded bg-primaryLighter text-xs font-semibold text-primary'>
                                +{metadata.designTools.length - 3}
                              </span>
                            </Tooltip>
                          )}
                        </div>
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

export default GraphicDesignContractsTable
