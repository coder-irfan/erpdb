'use client'

import { Icon } from '@iconify/react'
import Chip from '@mui/material/Chip'
import Link from '@mui/material/Link'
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
import { getTechnologyIcon, parseWebsiteContractMetadata } from '@/utils/websiteContractMetadata'
import { canTransitionCustomerContractStatus } from '@/data/contracts'

import tableStyles from '@core/styles/table.module.css'

const colors = {
  ACTIVE: 'success',
  DRAFT: 'secondary',
  PENDING: 'warning',
  PENDING_APPROVAL: 'warning',
  EXPIRED: 'error',
  TERMINATED: 'error',
  CANCELLED: 'error'
}

const domainHref = domain => (/^https?:\/\//i.test(domain) ? domain : `https://${domain}`)

const hasEnded = endDate => {
  const end = new Date(endDate)
  const today = new Date()

  today.setHours(0, 0, 0, 0)

  return !Number.isNaN(end.getTime()) && end < today
}

const expirationTone = days => {
  if (days <= 7) return 'error'
  if (days <= 31) return 'warning'

  return null
}

const WebsiteContractsTable = ({
  data,
  loading,
  statusUpdating,
  page,
  rowsPerPage,
  locale,
  dictionary,
  websiteDictionary: w = {},
  parseMetadata = parseWebsiteContractMetadata,
  variant = 'website',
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

  const actions = contract => (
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
        getMobileRowId={row => row.id}
        onPrimaryClick={onView}
        renderMobilePrimary={contract => (
          <div>
            <Typography color='primary' className='font-bold'>
              {contract.contract_number}
            </Typography>
            <Typography variant='caption'>{contract.client?.company_name || dictionary.common.notAvailable}</Typography>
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
          {
            id: 'client',
            label: w.client || 'Client',
            render: row => row.client?.company_name || dictionary.common.notAvailable
          },
          {
            id: 'term',
            label: w.term || 'Term',
            render: row => (
              <TableDateRange
                start={formatDisplayDate(row.start_date, locale)}
                end={formatDisplayDate(row.end_date, locale)}
              />
            )
          },
          ...(variant === 'website'
            ? [
                {
                  id: 'domain',
                  label: w.domain || 'Domain',
                  render: row => parseMetadata(row.service_metadata).domain || '—'
                }
              ]
            : [])
        ]}
        emptyState={{
          icon: 'tabler-world-code',
          title: w.emptyTitle || 'No website contracts',
          description: w.emptyDescription || 'Create the first Website Development contract.',
          actionLabel: canCreate ? w.add || dictionary.actions.add : undefined,
          onAction: canCreate ? onAdd : undefined
        }}
      >
        <div className='no-scrollbar overflow-x-auto'>
          <table className={tableStyles.table}>
            <thead>
              <tr>
                <th>{w.contractTitleColumn || 'Contract & Title'}</th>
                <th>{w.client || 'Client'}</th>
                <th>{w.techStack || 'Tech Stack'}</th>
                {variant === 'website' && <th>{w.domain || 'Domain'}</th>}
                <th className='text-end'>{w.financials || 'Financials'}</th>
                <th>{w.expiration || 'Expiration'}</th>
                <th>{dictionary.table.status || 'Status'}</th>
                <th className='text-end'>{dictionary.table.actions}</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <TableSkeletonRows columns={variant === 'database' ? 7 : 8} />
              ) : data.contracts.length === 0 ? (
                <TableEmptyStateRow
                  colSpan={variant === 'database' ? 7 : 8}
                  icon='tabler-world-code'
                  title={w.emptyTitle || 'No website contracts'}
                  description={w.emptyDescription || 'Create the first Website Development contract.'}
                  actionLabel={canCreate ? w.add || dictionary.actions.add : null}
                  onAction={canCreate ? onAdd : null}
                />
              ) : (
                data.contracts.map(contract => {
                  const metadata = parseMetadata(contract.service_metadata)
                  const expirationColor = expirationTone(contract.remaining_days)

                  const expirationLabel =
                    contract.remaining_days < 0
                      ? (w.daysExpired || '{days} days expired').replace('{days}', Math.abs(contract.remaining_days))
                      : (w.daysLeft || '{days} days left').replace('{days}', contract.remaining_days)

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
                        <div className='flex max-is-32 flex-wrap gap-1'>
                          {metadata.technologies.length
                            ? metadata.technologies.slice(0, 3).map(technology => (
                                <Tooltip key={technology} title={technology}>
                                  <span className='flex size-7 items-center justify-center rounded bg-actionHover'>
                                    <Icon icon={getTechnologyIcon(technology)} className='text-lg' />
                                  </span>
                                </Tooltip>
                              ))
                            : '—'}
                          {metadata.technologies.length > 3 && (
                            <Tooltip title={metadata.technologies.slice(3).join(', ')}>
                              <span className='flex size-7 items-center justify-center rounded bg-primaryLighter text-xs font-semibold text-primary'>
                                +{metadata.technologies.length - 3}
                              </span>
                            </Tooltip>
                          )}
                        </div>
                      </td>
                      {variant === 'website' && (
                        <td>
                          {metadata.domain ? (
                            <Link
                              className='inline-flex max-is-[180px] truncate rounded bg-primaryLighter px-2 py-1 text-primary'
                              href={domainHref(metadata.domain)}
                              target='_blank'
                              rel='noreferrer'
                              variant='caption'
                            >
                              {metadata.domain}
                            </Link>
                          ) : (
                            <Typography variant='caption'>—</Typography>
                          )}
                        </td>
                      )}
                      <td className='text-end'>
                        <div className='flex flex-col items-end'>
                          <DualCurrencyAmount
                            amount={contract.total_amount}
                            amountBase={contract.amount_base}
                            currency={contract.currency}
                            exchangeRate={contract.exchange_rate}
                            locale={locale}
                            className='items-end'
                          />
                        </div>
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

export default WebsiteContractsTable
