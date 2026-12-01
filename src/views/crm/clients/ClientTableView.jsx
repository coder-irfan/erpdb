'use client'

import Chip from '@mui/material/Chip'
import Tooltip from '@mui/material/Tooltip'
import Typography from '@mui/material/Typography'

import DashboardTablePagination from '@/components/table/DashboardTablePagination'
import { useCurrency } from '@/contexts/CurrencyContext'
import QuickContact from '@/components/common/QuickContact'
import EntityActionsMenu from '@/components/table/EntityActionsMenu'
import TableEmptyStateRow from '@/components/table/TableEmptyStateRow'
import TableSkeletonRows from '@/components/table/TableSkeletonRows'
import ResponsiveDataTable from '@/components/tables/ResponsiveDataTable'
import { hasAgencyServices } from '@/libs/appMode'
import { formatStatusLabel } from '@/utils/formatStatusLabel'

import tableStyles from '@core/styles/table.module.css'

const agencyServicesEnabled = hasAgencyServices()

const MetricChip = ({ icon, value, label, color }) => (
  <Tooltip title={label}>
    <Chip size='small' variant='tonal' color={color} icon={<i className={icon} />} label={value} />
  </Tooltip>
)

const clientServices = client =>
  Array.from(
    new Map(
      (client.service_leads || [])
        .map(lead => lead.service_type)
        .filter(Boolean)
        .map(service => [service.id, service])
    ).values()
  )

const ClientTableView = ({
  data,
  loading,
  page,
  rowsPerPage,
  locale,
  currencyCode,
  dictionary,
  canCreate,
  canUpdate,
  canLogActivity,
  canDelete,
  statusUpdating,
  onPageChange,
  onRowsPerPageChange,
  onView,
  onActivity,
  onEdit,
  onDelete,
  onInactivate,
  onReactivate,
  onAdd
}) => {
  const { currentCurrency, formatCurrency } = useCurrency()

  const revenue = client =>
    formatCurrency(currentCurrency === 'USD' ? client.total_revenue_usd : client.total_revenue, locale, currentCurrency)

  const renderActions = client => (
    <EntityActionsMenu
      locale={locale}
      actions={[
        { label: dictionary.actions.view, icon: 'tabler-eye', onClick: () => onView(client) },
        canLogActivity && {
          label: dictionary.actions.activity,
          icon: 'tabler-activity',
          onClick: () => onActivity(client)
        },
        canUpdate && { label: dictionary.actions.edit, icon: 'tabler-edit', onClick: () => onEdit(client) },
        canUpdate &&
          client.status === 'ACTIVE' && {
            label: dictionary.actions.inactivate,
            icon: 'tabler-user-off',
            color: 'warning',
            disabled: statusUpdating === client.id,
            onClick: () => onInactivate(client)
          },
        canUpdate &&
          client.status === 'INACTIVE' && {
            label: dictionary.actions.reactivate,
            icon: 'tabler-user-check',
            color: 'success',
            disabled: statusUpdating === client.id,
            onClick: () => onReactivate(client)
          },
        canDelete &&
          client.can_delete && {
            label: dictionary.actions.delete,
            icon: 'tabler-trash',
            color: 'error',
            onClick: () => onDelete(client)
          }
      ]}
      moreActionsLabel={dictionary.table.actions}
    />
  )

  return (
    <>
      <ResponsiveDataTable
        mobileSurfaceClassName='rounded-2xl border-divider/80'
        mobileRows={data.clients}
        loading={loading}
        getMobileRowId={client => client.id}
        onPrimaryClick={onView}
        renderMobilePrimary={client => (
          <div className='min-is-0'>
            <div className='min-is-0'>
              <Typography className='truncate font-semibold' color='text.primary'>
                {client.company_name}
              </Typography>
              <Typography variant='body2' color='text.secondary' className='truncate'>
                {client.primary_contact_name || '—'}
              </Typography>
            </div>
          </div>
        )}
        renderMobileStatus={client => (
          <Chip
            size='small'
            variant='tonal'
            color={client.status === 'ACTIVE' ? 'success' : 'secondary'}
            label={formatStatusLabel(client.status, dictionary.status[client.status])}
          />
        )}
        renderMobileActions={renderActions}
        mobileMetadata={[
          {
            id: 'contact-channels',
            label: dictionary.table.emailPhone,
            render: client =>
              client.email || client.phone ? (
                <QuickContact table email={client.email} phone={client.phone} showMenuIndicator={false}>
                  {client.email && client.phone ? `${client.email} · ${client.phone}` : client.email || client.phone}
                </QuickContact>
              ) : (
                '—'
              )
          },
          ...(agencyServicesEnabled
            ? [
                {
                  id: 'services',
                  label: dictionary.table.service || dictionary.fields.service,
                  render: client => {
                    const services = clientServices(client)

                    return services.length ? services.map(service => service.label).join(', ') : '—'
                  }
                }
              ]
            : []),
          {
            id: 'metrics',
            label: dictionary.table.metrics,
            render: client =>
              `${dictionary.metrics.projects}: ${client._count.projects} · ${dictionary.metrics.contracts}: ${client._count.contracts} · ${dictionary.metrics.invoices}: ${client._count.invoices}`
          },
          {
            id: 'revenue',
            label: dictionary.table.revenue,
            render: revenue
          }
        ]}
        emptyState={{
          icon: 'tabler-building-off',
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
                <th>{dictionary.table.company}</th>
                <th>{dictionary.table.emailPhone}</th>
                {agencyServicesEnabled && <th>{dictionary.table.service || dictionary.fields.service}</th>}
                <th>{dictionary.table.metrics}</th>
                <th className='text-end'>{dictionary.table.revenue}</th>
                <th>{dictionary.table.status}</th>
                <th className='text-end'>{dictionary.table.actions}</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <TableSkeletonRows columns={agencyServicesEnabled ? 7 : 6} />
              ) : data.clients.length === 0 ? (
                <TableEmptyStateRow
                  colSpan={agencyServicesEnabled ? 7 : 6}
                  icon='tabler-building-off'
                  title={dictionary.empty.title}
                  description={dictionary.empty.description}
                  actionLabel={canCreate ? dictionary.actions.add : null}
                  onAction={canCreate ? onAdd : null}
                />
              ) : (
                data.clients.map(client => (
                  <tr key={client.id}>
                    <td className='cursor-pointer' onClick={() => onView(client)}>
                      <div className='min-is-[220px]'>
                        <div className='min-is-0'>
                          <Typography className='font-semibold' color='text.primary'>
                            {client.company_name}
                          </Typography>
                          <Typography variant='body2' color='text.secondary' className='max-is-[240px] truncate'>
                            {client.primary_contact_name || '—'}
                          </Typography>
                        </div>
                      </div>
                    </td>
                    <td>
                      <Tooltip title={[client.email, client.phone].filter(Boolean).join(' · ')}>
                        <Typography variant='body2' color='text.secondary' className='max-is-[260px]'>
                          {client.email || client.phone ? (
                            <QuickContact
                              table
                              email={client.email}
                              phone={client.phone}
                              showMenuIndicator={false}
                              className='flex-col items-start gap-0'
                            >
                              {client.email && <span className='break-all'>{client.email}</span>}
                              {client.phone && (
                                <bdi dir='ltr' className='phone-number inline-block'>
                                  {client.phone}
                                </bdi>
                              )}
                            </QuickContact>
                          ) : (
                            '—'
                          )}
                        </Typography>
                      </Tooltip>
                    </td>
                    {agencyServicesEnabled && (
                      <td>
                        <div className='flex min-is-[130px] flex-wrap gap-1.5'>
                          {clientServices(client).length
                            ? clientServices(client).map(service => (
                                <Chip
                                  key={service.id}
                                  size='small'
                                  variant='tonal'
                                  color='primary'
                                  label={service.label}
                                />
                              ))
                            : '—'}
                        </div>
                      </td>
                    )}
                    <td>
                      <div className='flex flex-wrap gap-2'>
                        <MetricChip
                          icon='tabler-briefcase'
                          value={client._count.projects}
                          label={dictionary.metrics.projects}
                          color='primary'
                        />
                        <MetricChip
                          icon='tabler-file-text'
                          value={client._count.contracts}
                          label={dictionary.metrics.contracts}
                          color='info'
                        />
                        <MetricChip
                          icon='tabler-receipt'
                          value={client._count.invoices}
                          label={dictionary.metrics.invoices}
                          color='warning'
                        />
                      </div>
                    </td>
                    <td className='text-end font-semibold' style={{ color: 'var(--mui-palette-text-primary)' }}>
                      {revenue(client)}
                    </td>
                    <td>
                      <Chip
                        size='small'
                        variant='tonal'
                        color={client.status === 'ACTIVE' ? 'success' : 'secondary'}
                        label={formatStatusLabel(client.status, dictionary.status[client.status])}
                      />
                    </td>
                    <td className='text-end' onClick={event => event.stopPropagation()}>
                      {renderActions(client)}
                    </td>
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

export default ClientTableView
