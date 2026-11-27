'use client'

import Chip from '@mui/material/Chip'
import LinearProgress from '@mui/material/LinearProgress'
import Tooltip from '@mui/material/Tooltip'
import Typography from '@mui/material/Typography'

import UserAvatar from '@/components/common/UserAvatar'
import DualCurrencyAmount from '@/components/currency/DualCurrencyAmount'
import DashboardTablePagination from '@/components/table/DashboardTablePagination'
import EntityActionsMenu from '@/components/table/EntityActionsMenu'
import TableDateRange from '@/components/table/TableDateRange'
import TableEmptyStateRow from '@/components/table/TableEmptyStateRow'
import TableSkeletonRows from '@/components/table/TableSkeletonRows'
import ResponsiveDataTable from '@/components/tables/ResponsiveDataTable'
import { canReopenProject, getProjectNextStatuses } from '@/libs/projectLifecycle'
import { formatDisplayDate } from '@/utils/afghanDate'

import tableStyles from '@core/styles/table.module.css'

const CHIP_COLORS = {
  ACTIVE: 'success',
  IN_PROGRESS: 'primary',
  PLANNING: 'info',
  ON_HOLD: 'warning',
  COMPLETED: 'success',
  CANCELLED: 'secondary',
  LOW: 'success',
  MEDIUM: 'info',
  HIGH: 'warning',
  URGENT: 'error'
}

const PALETTE_COLORS = new Set(['primary', 'secondary', 'success', 'error', 'info', 'warning'])
const DAY = 24 * 60 * 60 * 1000

const chipProps = option => {
  const configuredColor = option.color_code?.toLowerCase()

  if (PALETTE_COLORS.has(configuredColor)) return { color: configuredColor }

  if (/^#[0-9a-f]{6}$/i.test(configuredColor || '')) {
    return {
      sx: { color: configuredColor, backgroundColor: `${configuredColor}18`, borderColor: `${configuredColor}55` }
    }
  }

  return { color: CHIP_COLORS[option.value] || 'default' }
}

const timelineRemainingLabel = (project, dictionary) => {
  const now = new Date()
  const today = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())
  const endDate = new Date(project.end_date)
  const days = Math.ceil((endDate.getTime() - today) / DAY)

  if (days < 0) return dictionary.common.daysOverdue.replace('{days}', Math.abs(days))

  return dictionary.common.daysRemaining.replace('{days}', days)
}

const projectClientName = (project, dictionary) => project.client?.company_name || dictionary.common.notAvailable

const projectHoursAmountLabel = project => {
  const actualHours = Number(project.logged_hours || 0).toFixed(2)
  const estimatedHours = Number(project.estimated_hours || 0)

  if (estimatedHours <= 0) return `${actualHours}h`

  return `${actualHours} / ${estimatedHours.toFixed(2)}h`
}

const projectHoursLabel = (project, dictionary) =>
  `${projectHoursAmountLabel(project)} \u00b7 ${project.progress == null ? dictionary.common.noEstimate : `${project.progress}%`}`

const ProjectTableView = ({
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
  canManageMembers,
  canViewBudget = false,
  canDelete,
  statusOptions,
  onPageChange,
  onRowsPerPageChange,
  onView,
  onEdit,
  onMembers,
  onDelete,
  onCancel,
  onReopen,
  onStatusChange,
  onAdd
}) => {
  const renderActions = project => {
    const nextStatusValues = getProjectNextStatuses(project.status?.value)

    const nextStatusOptions = canChangeStatus
      ? statusOptions.filter(status => nextStatusValues.includes(status.value) && status.value !== 'CANCELLED')
      : []

    return (
      <EntityActionsMenu
        locale={locale}
        moreActionsLabel={dictionary.table.actions}
        actions={[
          { label: dictionary.actions.view, icon: 'tabler-eye', onClick: () => onView(project) },
          canUpdate && { label: dictionary.actions.edit, icon: 'tabler-edit', onClick: () => onEdit(project) },
          canManageMembers && {
            label: dictionary.actions.manageMembers,
            icon: 'tabler-users-plus',
            onClick: () => onMembers(project)
          },
          canChangeStatus &&
            nextStatusValues.includes('CANCELLED') && {
              label: dictionary.actions.cancelProject,
              icon: 'tabler-ban',
              color: 'error',
              skipConfirmation: true,
              onClick: () => onCancel(project)
            },
          canChangeStatus &&
            canReopenProject(project.status?.value) && {
              label: dictionary.actions.reopenProject,
              icon: 'tabler-refresh',
              skipConfirmation: true,
              onClick: () => onReopen(project)
            },
          canDelete &&
            project.can_delete && {
              label: dictionary.actions.delete,
              icon: 'tabler-trash',
              color: 'error',
              onClick: () => onDelete(project)
            }
        ]}
        statusOptions={nextStatusOptions}
        currentStatus={project.status_id}
        statusDisabled={statusUpdating === project.id}
        changeStatusLabel={dictionary.actions.changeStatus}
        onStatusChange={statusId => onStatusChange(project, statusId)}
      />
    )
  }

  return (
    <>
      <ResponsiveDataTable
        mobileSurfaceClassName='rounded-xl border-divider/80 shadow-none'
        mobileRows={data.projects}
        loading={loading}
        getMobileRowId={project => project.id}
        onPrimaryClick={onView}
        renderMobilePrimary={project => (
          <div className='flex min-is-0 items-center gap-3'>
            <span className='flex size-9 shrink-0 items-center justify-center rounded bg-primaryLighter text-primary'>
              <i className='tabler-briefcase' />
            </span>
            <div className='min-is-0'>
              <Typography variant='body2' className='truncate font-bold text-primary'>
                {project.project_code}
              </Typography>
              <Typography variant='caption' color='text.secondary' className='mt-1 block truncate'>
                {project.title}
              </Typography>
            </div>
          </div>
        )}
        renderMobileStatus={project => (
          <Chip size='small' variant='tonal' label={project.status.label} {...chipProps(project.status)} />
        )}
        renderMobileActions={renderActions}
        mobileMetadata={[
          { id: 'client', label: dictionary.table.client, render: project => projectClientName(project, dictionary) },
          canViewBudget && {
            id: 'team',
            label: dictionary.table.team,
            render: project => project.project_manager?.full_name || dictionary.common.unassigned
          },
          {
            id: 'timeline',
            label: dictionary.table.timeline,
            render: project => (
              <TableDateRange
                start={formatDisplayDate(project.start_date, locale)}
                end={formatDisplayDate(project.end_date, locale)}
              />
            )
          },
          {
            id: 'hours',
            label: dictionary.table.hours,
            render: project => projectHoursLabel(project, dictionary)
          },
          {
            id: 'budget',
            label: dictionary.table.budget,
            render: project => (
              <DualCurrencyAmount
                amount={project.budget}
                amountBase={project.amount_base}
                currency={project.currency}
                exchangeRate={project.exchange_rate}
                locale={locale}
              />
            )
          },
          { id: 'priority', label: dictionary.table.priority, render: project => project.priority.label }
        ].filter(Boolean)}
        emptyState={{
          icon: 'tabler-folders-off',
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
                <th>{dictionary.table.project}</th>
                <th>{dictionary.table.client}</th>
                <th>{dictionary.table.team}</th>
                <th>{dictionary.table.timeline}</th>
                <th>{dictionary.table.hours}</th>
                {canViewBudget && <th className='text-end'>{dictionary.table.budget}</th>}
                <th>{dictionary.table.status}</th>
                <th>{dictionary.table.priority}</th>
                <th className='text-end'>{dictionary.table.actions}</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <TableSkeletonRows columns={canViewBudget ? 9 : 8} />
              ) : data.projects.length === 0 ? (
                <TableEmptyStateRow
                  colSpan={canViewBudget ? 9 : 8}
                  icon='tabler-folders-off'
                  title={dictionary.empty.title}
                  description={dictionary.empty.description}
                  actionLabel={canCreate ? dictionary.actions.add : null}
                  onAction={canCreate ? onAdd : null}
                />
              ) : (
                data.projects.map(project => (
                  <tr key={project.id}>
                    <td className='cursor-pointer' onClick={() => onView(project)}>
                      <div className='flex min-is-[210px] items-center gap-3'>
                        <span className='flex size-9 shrink-0 items-center justify-center rounded bg-primaryLighter text-primary'>
                          <i className='tabler-briefcase' />
                        </span>
                        <div className='min-is-0'>
                          <Typography variant='body2' className='truncate font-bold text-primary'>
                            {project.project_code}
                          </Typography>
                          <Tooltip title={project.title}>
                            <Typography
                              variant='caption'
                              color='text.secondary'
                              className='mt-1 block max-is-[210px] truncate'
                            >
                              {project.title}
                            </Typography>
                          </Tooltip>
                        </div>
                      </div>
                    </td>
                    <td>
                      <Typography variant='body2' className='min-is-[150px] whitespace-nowrap font-medium'>
                        {projectClientName(project, dictionary)}
                      </Typography>
                    </td>
                    <td>
                      <div className='flex min-is-[185px] items-center gap-3'>
                        <Tooltip title={project.project_manager?.full_name || dictionary.common.unassigned}>
                          <UserAvatar
                            user={project.project_manager || { name: dictionary.common.unassigned }}
                            size={36}
                          />
                        </Tooltip>
                        <div>
                          <Typography variant='body2' className='max-is-[125px] truncate'>
                            {project.project_manager?.full_name || dictionary.common.unassigned}
                          </Typography>
                          {project.members.length ? (
                            <div className='flex items-center gap-1'>
                              {project.members.slice(0, 2).map(member => (
                                <Tooltip
                                  key={member.id}
                                  title={`${member.staff.full_name}${member.role ? ` · ${member.role}` : ''}`}
                                >
                                  <span>
                                    <UserAvatar user={member.staff} size={24} />
                                  </span>
                                </Tooltip>
                              ))}
                              {project.members.length > 2 && (
                                <Typography variant='caption' color='text.secondary' className='text-xs'>
                                  +{project.members.length - 2}
                                </Typography>
                              )}
                            </div>
                          ) : (
                            <Typography variant='caption' color='text.secondary'>
                              {dictionary.common.noTeam}
                            </Typography>
                          )}
                        </div>
                      </div>
                    </td>
                    <td>
                      <Tooltip title={timelineRemainingLabel(project, dictionary)}>
                        <div className='flex min-is-[185px] cursor-default flex-col items-start gap-1'>
                          <TableDateRange
                            start={formatDisplayDate(project.start_date, locale)}
                            end={formatDisplayDate(project.end_date, locale)}
                            className='text-sm'
                          />
                          {project.is_overdue ? (
                            <Chip size='small' variant='tonal' color='error' label={dictionary.common.overdue} />
                          ) : project.actual_end_date ? (
                            <Chip size='small' variant='tonal' color='success' label={dictionary.common.completed} />
                          ) : null}
                        </div>
                      </Tooltip>
                    </td>
                    <td>
                      <div className='min-is-[145px]'>
                        <div className='mb-1 flex justify-between gap-3'>
                          <Typography variant='caption'>{projectHoursAmountLabel(project)}</Typography>
                          <Typography variant='caption' color='text.secondary'>
                            {project.progress == null ? dictionary.common.noEstimate : `${project.progress}%`}
                          </Typography>
                        </div>
                        {Number(project.estimated_hours || 0) > 0 && (
                          <LinearProgress
                            variant='determinate'
                            value={Math.min(project.progress || 0, 100)}
                            color={project.progress > 100 ? 'error' : 'primary'}
                            className='bs-1.5 rounded'
                          />
                        )}
                      </div>
                    </td>
                    {canViewBudget && (
                      <td className='text-end'>
                        <DualCurrencyAmount
                          amount={project.budget}
                          amountBase={project.amount_base}
                          currency={project.currency}
                          exchangeRate={project.exchange_rate}
                          locale={locale}
                          className='min-is-[135px] items-end'
                        />
                      </td>
                    )}
                    <td>
                      <Chip size='small' variant='tonal' label={project.status.label} {...chipProps(project.status)} />
                    </td>
                    <td>
                      <Chip
                        size='small'
                        variant='outlined'
                        label={project.priority.label}
                        {...chipProps(project.priority)}
                      />
                    </td>
                    <td className='text-end' onClick={event => event.stopPropagation()}>
                      {renderActions(project)}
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
        rowsPerPageLabel={dictionary.common.rowsPerPage}
        ofLabel={dictionary.common.of}
        onPageChange={onPageChange}
        onRowsPerPageChange={onRowsPerPageChange}
      />
    </>
  )
}

export default ProjectTableView
