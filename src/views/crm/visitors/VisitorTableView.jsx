'use client'

import Chip from '@mui/material/Chip'
import Tooltip from '@mui/material/Tooltip'
import Typography from '@mui/material/Typography'

import DashboardTablePagination from '@/components/table/DashboardTablePagination'
import QuickContact from '@/components/common/QuickContact'
import UserAvatar from '@/components/common/UserAvatar'
import EntityActionsMenu from '@/components/table/EntityActionsMenu'
import TableEmptyStateRow from '@/components/table/TableEmptyStateRow'
import TableSkeletonRows from '@/components/table/TableSkeletonRows'
import ResponsiveDataTable from '@/components/tables/ResponsiveDataTable'
import { hasAgencyServices } from '@/libs/appMode'
import { formatStatusLabel } from '@/utils/formatStatusLabel'
import { isVisitorCheckoutOverdue } from '@/utils/visitorCheckout'

import tableStyles from '@core/styles/table.module.css'

const localeMap = { en: 'en-US', fa: 'fa-AF', ps: 'ps-AF' }
const agencyServicesEnabled = hasAgencyServices()

const formatTime = (value, locale) =>
  value
    ? new Intl.DateTimeFormat(localeMap[locale] || localeMap.en, { timeStyle: 'short' }).format(new Date(value))
    : '—'

const getDuration = visitor => {
  const end = visitor.check_out_time ? new Date(visitor.check_out_time) : new Date()
  const minutes = Math.max(0, Math.floor((end.getTime() - new Date(visitor.visited_at).getTime()) / 60_000))

  if (minutes < 60) return `${minutes} min`

  const hours = Math.floor(minutes / 60)
  const remainder = minutes % 60

  return remainder ? `${hours}h ${remainder}m` : `${hours}h`
}

const VisitorTableView = ({
  data,
  loading,
  page,
  rowsPerPage,
  locale,
  dictionary,
  canCreate,
  canUpdate,
  canCheckout,
  canConvert,
  canDelete,
  busyId,
  onPageChange,
  onRowsPerPageChange,
  onCheckout,
  onConvert,
  onEdit,
  onDelete,
  onAdd,
  onView
}) => {
  const getPurposeLabel = visitor =>
    data.options.purposes?.find(option => option.value === visitor.purpose)?.label ||
    dictionary.purposes[visitor.purpose] ||
    visitor.purpose

  const renderActions = visitor => (
    <EntityActionsMenu
      actions={[
        { label: dictionary.actions.view, icon: 'tabler-eye', onClick: () => onView(visitor) },
        canCheckout &&
          visitor.status === 'CHECKED_IN' && {
            label: dictionary.actions.checkout,
            icon: 'tabler-door-exit',
            disabled: busyId === visitor.id,
            onClick: () => onCheckout(visitor)
          },
        canConvert &&
          visitor.status === 'COMPLETED' &&
          !visitor.converted_lead && {
            label: dictionary.actions.convert,
            icon: 'tabler-user-share',
            disabled: busyId === visitor.id,
            onClick: () => onConvert(visitor)
          },
        canUpdate &&
          !visitor.converted_lead && {
            label: dictionary.actions.edit,
            icon: 'tabler-edit',
            disabled: busyId === visitor.id,
            onClick: () => onEdit(visitor)
          },
        canDelete &&
          visitor.status === 'CHECKED_IN' &&
          !visitor.converted_lead && {
            label: dictionary.actions.delete,
            icon: 'tabler-trash',
            color: 'error',
            disabled: busyId === visitor.id,
            onClick: () => onDelete(visitor)
          }
      ]}
      moreActionsLabel={dictionary.table.actions}
    />
  )

  return (
    <>
      <ResponsiveDataTable
        mobileSurfaceClassName='rounded-2xl border-divider/80'
        mobileRows={data.visitors}
        loading={loading}
        getMobileRowId={visitor => visitor.id}
        renderMobilePrimary={visitor => (
          <div className='flex min-is-0 items-center gap-3'>
            <UserAvatar user={visitor} size={40} />
            <div className='min-is-0'>
              <Typography className='truncate font-semibold' color='text.primary'>
                {visitor.full_name}
              </Typography>
              <Typography variant='body2' color='text.secondary' className='truncate'>
                {visitor.company_name || '—'}
              </Typography>
            </div>
          </div>
        )}
        renderMobileStatus={visitor => (
          <div className='flex flex-wrap items-center justify-end gap-1'>
            <Chip
              size='small'
              variant='tonal'
              color={visitor.status === 'CHECKED_IN' ? 'warning' : 'success'}
              label={formatStatusLabel(visitor.status, dictionary.status[visitor.status])}
            />
            {isVisitorCheckoutOverdue(visitor) && (
              <Chip size='small' variant='tonal' color='error' label={dictionary.checkout.delayed} />
            )}
          </div>
        )}
        renderMobileActions={renderActions}
        mobileMetadata={[
          {
            id: 'contact',
            label: dictionary.table.contact,
            render: visitor => (
              <QuickContact table email={visitor.email} phone={visitor.phone}>
                {visitor.email || visitor.phone || '—'}
              </QuickContact>
            )
          },
          ...(agencyServicesEnabled
            ? [
                {
                  id: 'service',
                  label: dictionary.table.service || dictionary.fields.service,
                  render: visitor => visitor.service_type?.label || '—'
                }
              ]
            : []),
          { id: 'purpose', label: dictionary.table.purpose, render: getPurposeLabel },
          {
            id: 'check-in',
            label: dictionary.table.times,
            render: visitor => formatTime(visitor.visited_at, locale)
          },
          {
            id: 'check-out',
            label: dictionary.table.duration,
            render: visitor =>
              visitor.check_out_time
                ? `${formatTime(visitor.check_out_time, locale)} · ${getDuration(visitor)}`
                : getDuration(visitor)
          },
          {
            id: 'converted',
            label: dictionary.status.CONVERTED,
            render: visitor => (visitor.converted_lead ? dictionary.status.CONVERTED : '—')
          }
        ]}
        emptyState={{
          icon: 'tabler-users-minus',
          title: dictionary.empty.title,
          description: dictionary.empty.description,
          actionLabel: canCreate ? dictionary.actions.add : undefined,
          onAction: canCreate ? onAdd : undefined
        }}
        onPrimaryClick={row => onView(row.original || row)}
      >
        <div className='no-scrollbar overflow-x-auto scroll-smooth'>
          <table className={tableStyles.table}>
            <thead>
              <tr>
                <th>{dictionary.table.visitor}</th>
                <th>{dictionary.table.contact}</th>
                {agencyServicesEnabled && <th>{dictionary.table.service || dictionary.fields.service}</th>}
                <th>{dictionary.table.purpose}</th>
                <th>{dictionary.table.times}</th>
                <th>{dictionary.table.status}</th>
                <th className='text-end'>{dictionary.table.actions}</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <TableSkeletonRows columns={agencyServicesEnabled ? 7 : 6} />
              ) : data.visitors.length === 0 ? (
                <TableEmptyStateRow
                  colSpan={agencyServicesEnabled ? 7 : 6}
                  icon='tabler-users-minus'
                  title={dictionary.empty.title}
                  description={dictionary.empty.description}
                  actionLabel={canCreate ? dictionary.actions.add : null}
                  onAction={canCreate ? onAdd : null}
                />
              ) : (
                data.visitors.map(visitor => (
                  <tr key={visitor.id}>
                    <td className='cursor-pointer' onClick={() => onView(visitor)}>
                      <div className='flex min-is-[220px] items-center gap-3'>
                        <UserAvatar user={visitor} size={40} />
                        <div>
                          <Typography className='font-semibold' color='text.primary'>
                            {visitor.full_name}
                          </Typography>
                          <Tooltip title={visitor.company_name || '—'}>
                            <Typography variant='body2' color='text.secondary' className='max-is-[240px] truncate'>
                              {visitor.company_name || '—'}
                            </Typography>
                          </Tooltip>
                        </div>
                      </div>
                    </td>
                    <td>
                      <div className='min-is-[180px]'>
                        <QuickContact table email={visitor.email} phone={visitor.phone}>
                          {visitor.email || visitor.phone || '—'}
                        </QuickContact>
                      </div>
                    </td>
                    {agencyServicesEnabled && (
                      <td>
                        <Chip size='small' variant='tonal' color='primary' label={visitor.service_type?.label || '—'} />
                      </td>
                    )}
                    <td>
                      <div className='flex items-center gap-1.5'>
                        <Typography variant='body2' color='text.primary'>
                          {getPurposeLabel(visitor)}
                        </Typography>
                        {visitor.notes && (
                          <Tooltip title={visitor.notes}>
                            <i className='tabler-notes text-sm lg:text-base text-textSecondary' />
                          </Tooltip>
                        )}
                      </div>
                    </td>
                    <td>
                      <Tooltip title={`${dictionary.table.duration}: ${getDuration(visitor)}`} arrow>
                        <div className='flex min-is-[180px] items-center gap-2 whitespace-nowrap'>
                          <Chip
                            size='small'
                            variant='tonal'
                            color='warning'
                            icon={<i className='tabler-login' />}
                            label={formatTime(visitor.visited_at, locale)}
                          />
                          {visitor.check_out_time && (
                            <Chip
                              size='small'
                              variant='tonal'
                              color='success'
                              icon={<i className='tabler-logout' />}
                              label={formatTime(visitor.check_out_time, locale)}
                            />
                          )}
                        </div>
                      </Tooltip>
                    </td>
                    <td>
                      <div className='flex flex-col items-start gap-1'>
                        <Chip
                          size='small'
                          variant='tonal'
                          color={visitor.status === 'CHECKED_IN' ? 'warning' : 'success'}
                          label={formatStatusLabel(visitor.status, dictionary.status[visitor.status])}
                        />
                        {isVisitorCheckoutOverdue(visitor) && (
                          <Chip size='small' variant='tonal' color='error' label={dictionary.checkout.delayed} />
                        )}
                        {visitor.converted_lead && (
                          <Chip
                            size='small'
                            variant='tonal'
                            color='primary'
                            icon={<i className='tabler-user-share' />}
                            label={dictionary.status.CONVERTED}
                          />
                        )}
                      </div>
                    </td>
                    <td className='text-end'>{renderActions(visitor)}</td>
                  </tr>
                ))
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

export default VisitorTableView
