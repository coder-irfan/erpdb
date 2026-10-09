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
              `${parseWebsiteContractMetadata(row.service_metadata).pageCount || '—'} ${w.pagesSuffix || 'Pages'}`
          },
          {
            id: 'term',
            label: w.term || 'Term',
            render: row => `${formatDisplayDate(row.start_date, locale)} — ${formatDisplayDate(row.end_date, locale)}`
          },
          {
            id: 'domain',
            label: w.domain || 'Domain',
            render: row => parseWebsiteContractMetadata(row.service_metadata).domain || '—'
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
                <th>{w.techStack || 'Tech Stack'}</th>
                <th>{w.scope || 'Scope'}</th>
                <th>{w.hostDomain || 'Host & Domain'}</th>
                <th className='text-end'>{w.financials || 'Financials'}</th>
                <th>{w.statusExpiration || 'Status & Expiration'}</th>
                <th className='text-end'>{dictionary.table.actions}</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <TableSkeletonRows columns={8} />
              ) : data.contracts.length === 0 ? (
                <TableEmptyStateRow
                  colSpan={8}
                  icon='tabler-world-code'
                  title={w.emptyTitle || 'No website contracts'}
                  description={w.emptyDescription || 'Create the first Website Development contract.'}
                  actionLabel={canCreate ? w.add || dictionary.actions.add : null}
                  onAction={canCreate ? onAdd : null}
                />
              ) : (
                data.contracts.map(contract => {
                  const metadata = parseWebsiteContractMetadata(contract.service_metadata)

                  return (
                    <tr key={contract.id}>
                      <td className='cursor-pointer' onClick={() => onView(contract)}>
                        <Typography color='primary' className='font-semibold whitespace-nowrap'>
                          {contract.contract_number}
                        </Typography>
                        <Typography variant='caption' color='text.secondary'>
                          {contract.title}
                        </Typography>
                      </td>
                      <td>
                        <Typography variant='body2' className='font-medium'>
                          {contract.client.company_name}
                        </Typography>
                        <Typography variant='caption' color='text.secondary'>
                          {contract.client.primary_contact_name || contract.client.email}
                        </Typography>
                      </td>
                      <td>
                        <div className='flex max-is-32 flex-wrap gap-1'>
                          {metadata.technologies.length
                            ? metadata.technologies.slice(0, 8).map(technology => (
                                <Tooltip key={technology} title={technology}>
                                  <span className='flex size-7 items-center justify-center rounded bg-actionHover'>
                                    <Icon icon={getTechnologyIcon(technology)} className='text-lg' />
                                  </span>
                                </Tooltip>
                              ))
                            : '—'}
                        </div>
                      </td>
                      <td>
                        <Chip
                          size='small'
                          variant='tonal'
                          label={metadata.pageCount ? `${metadata.pageCount} ${w.pagesSuffix || 'Pages'}` : '—'}
                        />
                        <div className='mt-1 flex flex-wrap gap-1'>
                          {metadata.languages.map(language => (
                            <Chip key={language} size='small' label={getLanguageCode(language)} />
                          ))}
                        </div>
                      </td>
                      <td>
                        <Chip size='small' variant='tonal' label={metadata.host || '—'} />
                        {metadata.domain ? (
                          <Link
                            className='mt-1 block'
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
                      <td className='text-end'>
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
                      </td>
                      <td>
                        <Chip
                          size='small'
                          variant='tonal'
                          color={colors[contract.status.value] || 'default'}
                          label={contract.status.label}
                        />
                        <Typography
                          variant='caption'
                          className='mt-1 block whitespace-nowrap'
                          color={contract.remaining_days <= 30 ? 'warning.main' : 'text.secondary'}
                        >
                          {formatDisplayDate(contract.end_date, locale)} ·{' '}
                          {contract.remaining_days < 0
                            ? (w.daysExpired || '{days} days expired').replace(
                                '{days}',
                                Math.abs(contract.remaining_days)
                              )
                            : (w.daysLeft || '{days} days left').replace('{days}', contract.remaining_days)}
                        </Typography>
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
