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
import { canTransitionCustomerContractStatus } from '@/data/contracts'
import { hasAgencyServices } from '@/libs/appMode'
import { formatDisplayDate } from '@/utils/afghanDate'

import tableStyles from '@core/styles/table.module.css'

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

const remainingProps = days => {
  if (days <= 15) return { color: 'error', icon: 'tabler-alert-triangle' }

  return { color: 'warning', icon: 'tabler-clock' }
}

const showRemaining = days => Number.isFinite(Number(days)) && Number(days) >= 0 && Number(days) <= 30

const hasEnded = endDate => {
  const end = new Date(endDate)
  const today = new Date()

  today.setHours(0, 0, 0, 0)

  return !Number.isNaN(end.getTime()) && end < today
}

const ContractTableView = ({
  data,
  loading,
  statusUpdating,
  page,
  rowsPerPage,
  locale,
  dictionary,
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

    return data.statuses
      .filter(status => canTransitionCustomerContractStatus(contract.status?.value, status.value))
      .filter(status => status.value !== 'EXPIRED' || hasEnded(contract.end_date))
      .filter(status => status.id !== contract.status_id)
      .map(status => ({
        ...status,
        label: actionLabels[status.value] || status.label,
        skipConfirmation: status.value === 'TERMINATED'
      }))
  }

  const renderActions = contract => (
    <EntityActionsMenu
      locale={locale}
      actions={[
        { label: dictionary.actions.view, icon: 'tabler-eye', onClick: () => onView(contract) },
        canPrint && {
          label: dictionary.actions.printDocument || 'Print Document',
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
        getMobileRowId={contract => contract.id}
        onPrimaryClick={onView}
        renderMobilePrimary={contract => (
          <div className='flex min-is-0 items-center gap-3'>
            <span className='flex size-9 shrink-0 items-center justify-center rounded bg-primaryLighter text-primary'>
              <i className='tabler-file-certificate' />
            </span>
            <div className='min-is-0'>
              <Typography variant='body2' className='truncate font-semibold text-primary'>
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
            color={STATUS_COLORS[contract.status.value] || 'default'}
            label={contract.status.label}
          />
        )}
        renderMobileActions={renderActions}
        mobileMetadata={[
          {
            id: 'client',
            label: dictionary.table.client,
            render: contract => (
              <span className='truncate'>{contract.client?.company_name || dictionary.common.notAvailable}</span>
            )
          },
          {
            id: 'type',
            label: hasAgencyServices() ? dictionary.filters.serviceType : dictionary.fields.contractType,
            render: contract => contract.contract_type.label
          },
          {
            id: 'duration',
            label: dictionary.table.serviceDuration,
            render: contract => (
              <TableDateRange
                start={formatDisplayDate(contract.start_date, locale)}
                end={formatDisplayDate(contract.end_date, locale)}
              />
            )
          },
          {
            id: 'remaining',
            label: dictionary.table.endRemaining,
            render: contract =>
              showRemaining(contract.remaining_days)
                ? dictionary.remaining.days.replace('{days}', contract.remaining_days)
                : dictionary.common.notAvailable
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
          description: dictionary.empty.description,
          actionLabel: canCreate ? dictionary.actions.add : undefined,
          onAction: canCreate ? onAdd : undefined
        }}
      >
        <div className='no-scrollbar overflow-x-auto scroll-smooth'>
          <table className={tableStyles.table}>
            <thead>
              <tr>
                <th>{dictionary.table.contract}</th>
                <th>{dictionary.table.client}</th>
                <th>
                  {hasAgencyServices()
                    ? dictionary.table.serviceDuration
                    : `${dictionary.fields.contractType} / ${dictionary.table.duration}`}
                </th>
                <th>{dictionary.table.endRemaining}</th>
                <th className='text-end'>{dictionary.table.amount}</th>
                <th>{dictionary.table.status}</th>
                <th className='text-end'>{dictionary.table.actions}</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <TableSkeletonRows columns={7} />
              ) : data.contracts.length === 0 ? (
                <TableEmptyStateRow
                  colSpan={7}
                  icon='tabler-file-off'
                  title={dictionary.empty.title}
                  description={dictionary.empty.description}
                  actionLabel={canCreate ? dictionary.actions.add : null}
                  onAction={canCreate ? onAdd : null}
                />
              ) : (
                data.contracts.map(contract => {
                  const remaining = remainingProps(contract.remaining_days)

                  return (
                    <tr key={contract.id}>
                      <td className='cursor-pointer' onClick={() => onView(contract)}>
                        <div className='flex min-is-[210px] items-center gap-3'>
                          <span className='flex size-9 shrink-0 items-center justify-center rounded bg-primaryLighter text-primary'>
                            <i className='tabler-file-certificate' />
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
                      <td>
                        <div className='flex min-is-[170px] flex-col items-start gap-1'>
                          <Typography variant='body2' className='whitespace-nowrap font-medium'>
                            {contract.client?.company_name || dictionary.common.notAvailable}
                          </Typography>
                        </div>
                      </td>
                      <td>
                        <div className='min-is-[170px]'>
                          <Typography variant='body2' className='whitespace-nowrap font-medium'>
                            {contract.contract_type.label}
                          </Typography>
                          <Typography variant='caption' color='text.secondary'>
                            {contract.duration_option?.label || dictionary.common.notAvailable}
                          </Typography>
                        </div>
                      </td>
                      <td>
                        <div className='min-is-[170px]'>
                          <TableDateRange
                            start={formatDisplayDate(contract.start_date, locale)}
                            end={formatDisplayDate(contract.end_date, locale)}
                            className='text-sm'
                          />
                          {showRemaining(contract.remaining_days) && (
                            <Chip
                              size='small'
                              variant='tonal'
                              color={remaining.color}
                              icon={<i className={remaining.icon} />}
                              label={
                                contract.remaining_days < 0
                                  ? dictionary.remaining.expired.replace('{days}', Math.abs(contract.remaining_days))
                                  : dictionary.remaining.days.replace('{days}', contract.remaining_days)
                              }
                            />
                          )}
                        </div>
                      </td>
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
                        <Chip
                          size='small'
                          variant='tonal'
                          color={STATUS_COLORS[contract.status.value] || 'default'}
                          label={contract.status.label}
                        />
                      </td>
                      <td className='text-end' onClick={event => event.stopPropagation()}>
                        {renderActions(contract)}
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

export default ContractTableView
