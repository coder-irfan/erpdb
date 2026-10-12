'use client'

import { Icon } from '@iconify/react'
import Chip from '@mui/material/Chip'
import Link from '@mui/material/Link'
import Tooltip from '@mui/material/Tooltip'
import Typography from '@mui/material/Typography'

import DualCurrencyAmount from '@/components/currency/DualCurrencyAmount'
import DashboardTablePagination from '@/components/table/DashboardTablePagination'
import EntityActionsMenu from '@/components/table/EntityActionsMenu'
import TableEmptyStateRow from '@/components/table/TableEmptyStateRow'
import TableSkeletonRows from '@/components/table/TableSkeletonRows'
import ResponsiveDataTable from '@/components/tables/ResponsiveDataTable'
import { formatDisplayDate } from '@/utils/afghanDate'
import { getLanguageCode, getTechnologyIcon, parseWebsiteContractMetadata } from '@/utils/websiteContractMetadata'

import tableStyles from '@core/styles/table.module.css'

const colors = {
  ACTIVE: 'success',
  DRAFT: 'secondary',
  PENDING: 'warning',
  PENDING_APPROVAL: 'warning',
  EXPIRED: 'error',
  TERMINATED: 'error'
}

const domainHref = domain => (/^https?:\/\//i.test(domain) ? domain : `https://${domain}`)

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
        canDelete && {
          label: dictionary.actions.delete,
          icon: 'tabler-trash',
          color: 'error',
          onClick: () => onDelete(contract)
        }
      ]}
      statusOptions={
        canChangeStatus
          ? data.statuses.map(status => ({ ...status, skipConfirmation: status.value === 'TERMINATED' }))
          : []
      }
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
        renderMobilePrimary={contract => (
          <div>
            <Typography color='primary' className='font-semibold'>
              {contract.contract_number}
            </Typography>
            <Typography variant='caption'>{contract.client.company_name}</Typography>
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
          { id: 'client', label: w.client || 'Client', render: row => row.client.company_name },
          {
            id: 'scope',
            label: w.scope || 'Scope',
            render: row =>
              `${parseMetadata(row.service_metadata).pageCount || '—'} ${w.pagesSuffix || 'Pages / Views'}`
          },
          {
            id: 'term',
            label: w.term || 'Term',
            render: row => `${formatDisplayDate(row.start_date, locale)} — ${formatDisplayDate(row.end_date, locale)}`
          },
          {
            id: variant === 'database' ? 'languages' : 'domain',
            label: variant === 'database' ? w.languages || 'Languages' : w.domain || 'Domain',
            render: row => {
              const metadata = parseMetadata(row.service_metadata)

              return variant === 'database'
                ? metadata.languages.map(getLanguageCode).join(', ') || '—'
                : metadata.domain || '—'
            }
          }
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
                <th>{variant === 'database' ? w.techScope || 'Tech Stack & Scope' : w.techStack || 'Tech Stack'}</th>
                {variant === 'website' && <th>{w.scope || 'Scope'}</th>}
                <th>{variant === 'database' ? w.languages || 'Languages' : w.domain || 'Domain'}</th>
                <th className='text-end'>{w.financials || 'Financials'}</th>
                <th>{w.expiration || 'Expiration'}</th>
                <th>{dictionary.table.status || 'Status'}</th>
                <th className='text-end'>{dictionary.table.actions}</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <TableSkeletonRows columns={variant === 'database' ? 8 : 9} />
              ) : data.contracts.length === 0 ? (
                <TableEmptyStateRow
                  colSpan={variant === 'database' ? 8 : 9}
                  icon='tabler-world-code'
                  title={w.emptyTitle || 'No website contracts'}
                  description={w.emptyDescription || 'Create the first Website Development contract.'}
                  actionLabel={canCreate ? w.add || dictionary.actions.add : null}
                  onAction={canCreate ? onAdd : null}
                />
              ) : (
                data.contracts.map(contract => {
                  const metadata = parseMetadata(contract.service_metadata)

                  return (
                    <tr key={contract.id}>
                      <td className='cursor-pointer' onClick={() => onView(contract)}>
                        <div className='flex min-is-[180px] items-start gap-3'>
                          <span className='flex size-9 shrink-0 items-center justify-center rounded-lg bg-primaryLighter text-primary'>
                            <i className='tabler-file-certificate text-xl' />
                          </span>
                          <div className='min-is-0'>
                            <Typography color='primary' className='truncate font-semibold'>{contract.contract_number}</Typography>
                            <Typography variant='caption' color='text.secondary' className='block truncate'>{contract.title}</Typography>
                          </div>
                        </div>
                      </td>
                      <td>
                        <Typography variant='body2' className='font-medium'>
                          {contract.client.company_name}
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
                              <span className='flex size-7 items-center justify-center rounded bg-primaryLighter text-xs font-semibold text-primary'>+{metadata.technologies.length - 3}</span>
                            </Tooltip>
                          )}
                        </div>
                        {variant === 'database' && (
                          <Chip
                            className='mt-1'
                            size='small'
                            variant='tonal'
                            label={metadata.pageCount ? `${metadata.pageCount} ${w.pagesSuffix || 'Views'}` : '—'}
                          />
                        )}
                      </td>
                      {variant === 'website' && (
                        <td>
                          <Typography variant='body2' className='whitespace-nowrap font-medium'>
                            {metadata.pageCount ? `${metadata.pageCount} ${w.pagesSuffix || 'Pages'}` : '—'}
                          </Typography>
                          <div className='hidden'>
                            {metadata.languages.map(language => (
                              <Chip key={language} size='small' label={getLanguageCode(language)} />
                            ))}
                          </div>
                        </td>
                      )}
                      <td>
                        {variant === 'database' ? (
                          <div className='flex flex-wrap gap-1'>
                            {metadata.languages.length
                              ? metadata.languages.map(language => (
                                  <Chip key={language} size='small' variant='tonal' label={getLanguageCode(language)} />
                                ))
                              : '—'}
                          </div>
                        ) : (
                          <>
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
                          </>
                        )}
                      </td>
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
                        {metadata.extendFee && (
                          <Typography variant='caption' color='text.secondary'>
                            {w.extension || 'Extension'}: {metadata.extendFee} {contract.currency}
                          </Typography>
                          )}
                        </div>
                      </td>
                      <td>
                        <Tooltip title={contract.remaining_days < 0 ? `${Math.abs(contract.remaining_days)} days expired` : `${contract.remaining_days} days left`}>
                          <div className='inline-flex flex-col gap-1'>
                            <Typography variant='caption' className='whitespace-nowrap font-medium text-textPrimary'>{formatDisplayDate(contract.start_date, locale)}</Typography>
                            {contract.remaining_days >= 0 && contract.remaining_days <= 31 && (
                              <Chip size='small' variant='tonal' color='error' label={`${contract.remaining_days} Days Left`} />
                            )}
                            <Typography variant='caption' className='whitespace-nowrap font-medium text-textPrimary'>
                              {formatDisplayDate(contract.end_date, locale)}
                            </Typography>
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
