'use client'

import Chip from '@mui/material/Chip'
import LinearProgress from '@mui/material/LinearProgress'
import Tooltip from '@mui/material/Tooltip'
import Typography from '@mui/material/Typography'

import UserAvatar from '@/components/common/UserAvatar'
import DashboardTablePagination from '@/components/table/DashboardTablePagination'
import EntityActionsMenu from '@/components/table/EntityActionsMenu'
import TableEmptyStateRow from '@/components/table/TableEmptyStateRow'
import TableSkeletonRows from '@/components/table/TableSkeletonRows'
import ResponsiveDataTable from '@/components/tables/ResponsiveDataTable'
import { formatDisplayDate } from '@/utils/afghanDate'
import { canReopenTask, getTaskNextStatuses } from '@/libs/taskLifecycle'

import { optionChipProps } from './taskUi'

import tableStyles from '@core/styles/table.module.css'

const TaskTableView = ({
  data,
  loading,
  page,
  rowsPerPage,
  locale = 'en',
  dictionary,
  canCreate,
  canUpdate,
  canChangeStatus,
  canLogHours,
  canDelete,
  statusUpdating,
  onPageChange,
  onRowsPerPageChange,
  onView,
  onEdit,
  onLogHours,
  onDelete,
  onStatusChange,
  onReopen,
  onAdd
}) => {
  const renderActions = task => (
    <EntityActionsMenu
      locale={locale}
      moreActionsLabel={dictionary.table.actions}
      actions={[
        { label: dictionary.actions.view, icon: 'tabler-eye', onClick: () => onView(task) },
        canUpdate && { label: dictionary.actions.edit, icon: 'tabler-edit', onClick: () => onEdit(task) },
        canLogHours &&
          task.project &&
          !['COMPLETED', 'CANCELLED', 'ARCHIVED'].includes(task.status.value) &&
          ['PLANNING', 'IN_PROGRESS', 'ON_HOLD'].includes(task.project.status?.value) && {
            label: dictionary.actions.logHours,
            icon: 'tabler-clock-plus',
            onClick: () => onLogHours(task)
          },
        canChangeStatus &&
          canReopenTask(task.status.value) && {
            label: dictionary.actions.reopenTask,
            icon: 'tabler-refresh',
            onClick: () => onReopen(task)
          },
        canDelete &&
          task.can_hard_delete && {
            label: dictionary.actions.delete,
            icon: 'tabler-trash',
            color: 'error',
            onClick: () => onDelete(task)
          }
      ]}
      statusOptions={
        canChangeStatus
          ? data.statuses.filter(status => getTaskNextStatuses(task.status.value).includes(status.value))
          : []
      }
      currentStatus={task.status_id}
      statusDisabled={statusUpdating === task.id}
      changeStatusLabel={dictionary.actions.changeStatus}
      onStatusChange={statusId => onStatusChange(task, statusId)}
    />
  )

  return (
    <>
      <ResponsiveDataTable
        mobileSurfaceClassName='rounded-xl border-divider/80 shadow-none'
        mobileRows={data.tasks}
        loading={loading}
        getMobileRowId={task => task.id}
        onPrimaryClick={onView}
        renderMobilePrimary={task => (
          <div className='flex min-is-0 items-center gap-3'>
            <span className='flex size-9 shrink-0 items-center justify-center rounded bg-primaryLighter text-primary'>
              <i className='tabler-checkbox' />
            </span>
            <div className='min-is-0'>
              <Typography variant='body2' className='truncate font-semibold'>
                {task.title}
              </Typography>
              <Typography variant='caption' color='text.secondary' className='block truncate'>
                {task.project ? `${task.project.project_code} · ${task.project.title}` : dictionary.common.noProject}
              </Typography>
            </div>
          </div>
        )}
        renderMobileStatus={task => (
          <Chip size='small' variant='tonal' label={task.status.label} {...optionChipProps(task.status)} />
        )}
        renderMobileActions={renderActions}
        mobileMetadata={[
          {
            id: 'assignees',
            label: dictionary.table.assignees,
            render: task =>
              task.assignees.length
                ? task.assignees.map(assignee => assignee.staff.full_name).join(', ')
                : dictionary.common.unassigned
          },
          { id: 'priority', label: dictionary.table.priority, render: task => task.priority.label },
          {
            id: 'due-date',
            label: dictionary.table.dueDate,
            render: task => (task.due_date ? formatDisplayDate(task.due_date, locale) : dictionary.common.noDueDate)
          },
          {
            id: 'hours',
            label: dictionary.table.hours,
            render: task =>
              task.has_estimate
                ? `${task.actual_hours || 0} / ${task.estimated_hours || 0}h · ${task.progress}%`
                : `${task.actual_hours || 0}h · ${dictionary.common.noEstimate}`
          }
        ]}
        emptyState={{
          icon: 'tabler-list-check',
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
                <th>{dictionary.table.task}</th>
                <th>{dictionary.table.assignees}</th>
                <th>{dictionary.table.priority}</th>
                <th>{dictionary.table.dueDate}</th>
                <th>{dictionary.table.hours}</th>
                <th>{dictionary.table.status}</th>
                <th className='text-end'>{dictionary.table.actions}</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <TableSkeletonRows columns={7} />
              ) : data.tasks.length === 0 ? (
                <TableEmptyStateRow
                  colSpan={7}
                  icon='tabler-list-check'
                  title={dictionary.empty.title}
                  description={dictionary.empty.description}
                  actionLabel={canCreate ? dictionary.actions.add : null}
                  onAction={canCreate ? onAdd : null}
                />
              ) : (
                data.tasks.map(task => (
                  <tr key={task.id}>
                    <td className='cursor-pointer' onClick={() => onView(task)}>
                      <div className='flex min-is-[220px] items-center gap-3'>
                        <span className='flex size-9 shrink-0 items-center justify-center rounded bg-primaryLighter text-primary'>
                          <i className='tabler-checkbox' />
                        </span>
                        <div className='min-is-0'>
                          <Tooltip title={task.title}>
                            <Typography variant='body2' className='max-is-[220px] truncate font-semibold'>
                              {task.title}
                            </Typography>
                          </Tooltip>
                          <Typography variant='caption' color='text.secondary' className='whitespace-nowrap'>
                            {task.project
                              ? `${task.project.project_code} · ${task.project.title}`
                              : dictionary.common.noProject}
                          </Typography>
                        </div>
                      </div>
                    </td>
                    <td>
                      <div className='min-is-[130px]'>
                        {task.assignees.length ? (
                          <div className='flex items-center gap-1'>
                            {task.assignees.slice(0, 2).map(assignee => (
                              <Tooltip
                                key={assignee.id}
                                title={`${assignee.staff.full_name} · ${assignee.staff.position}`}
                              >
                                <span>
                                  <UserAvatar user={assignee.staff} size={32} />
                                </span>
                              </Tooltip>
                            ))}
                            {task.assignees.length > 2 && (
                              <Typography variant='caption' color='text.secondary'>
                                +{task.assignees.length - 2}
                              </Typography>
                            )}
                          </div>
                        ) : (
                          <Typography variant='body2' color='text.secondary'>
                            {dictionary.common.unassigned}
                          </Typography>
                        )}
                      </div>
                    </td>
                    <td>
                      <Chip
                        size='small'
                        variant='tonal'
                        label={task.priority.label}
                        {...optionChipProps(task.priority)}
                      />
                    </td>
                    <td>
                      <div className='min-is-[120px]'>
                        <Typography variant='body2' className={task.is_overdue ? 'font-medium text-error' : ''}>
                          {task.due_date ? formatDisplayDate(task.due_date, locale) : dictionary.common.noDueDate}
                        </Typography>
                        {task.is_overdue && (
                          <Typography variant='caption' color='error'>
                            {dictionary.common.overdue}
                          </Typography>
                        )}
                      </div>
                    </td>
                    <td>
                      <div className='min-is-[150px]'>
                        <div className='mb-1 flex justify-between gap-2'>
                          <Typography variant='caption'>
                            {task.has_estimate
                              ? `${task.actual_hours || 0} / ${task.estimated_hours || 0}h`
                              : `${task.actual_hours || 0}h · ${dictionary.common.noEstimate}`}
                          </Typography>
                          {task.has_estimate && (
                            <Typography variant='caption' color='text.secondary'>
                              {task.progress}%
                            </Typography>
                          )}
                        </div>
                        {task.has_estimate && (
                          <LinearProgress
                            variant='determinate'
                            value={Math.min(100, task.progress)}
                            color={task.progress > 100 ? 'error' : 'primary'}
                            className='bs-1.5 rounded'
                          />
                        )}
                      </div>
                    </td>
                    <td>
                      <Chip size='small' variant='tonal' label={task.status.label} {...optionChipProps(task.status)} />
                    </td>
                    <td className='text-end' onClick={event => event.stopPropagation()}>
                      {renderActions(task)}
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

export default TaskTableView
