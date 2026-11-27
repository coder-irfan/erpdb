'use client'

import { useState } from 'react'

import Card from '@mui/material/Card'
import CardContent from '@mui/material/CardContent'
import Chip from '@mui/material/Chip'
import LinearProgress from '@mui/material/LinearProgress'
import Tooltip from '@mui/material/Tooltip'
import Typography from '@mui/material/Typography'

import KanbanCardSkeleton from '@/components/common/KanbanCardSkeleton'
import UserAvatar from '@/components/common/UserAvatar'
import DualCurrencyAmount from '@/components/currency/DualCurrencyAmount'
import ConfirmationDeleteModal from '@/components/dialogs/ConfirmationDeleteModal'
import EntityActionsMenu from '@/components/table/EntityActionsMenu'
import { canReopenProject, getProjectNextStatuses } from '@/libs/projectLifecycle'
import { formatDisplayDate } from '@/utils/afghanDate'

const PALETTE_COLORS = new Set(['primary', 'secondary', 'success', 'error', 'warning', 'info'])

const optionChipProps = option => {
  const color = option?.color_code?.toLowerCase()

  if (PALETTE_COLORS.has(color)) return { color }
  if (/^#[0-9a-f]{6}$/i.test(color || ''))
    return { sx: { color, backgroundColor: `${color}18`, borderColor: `${color}55` } }

  return { color: 'default' }
}

const ProjectKanbanView = ({
  data,
  locale,
  dictionary,
  canUpdate,
  canChangeStatus,
  canManageMembers,
  canDelete,
  canViewBudget = false,
  loading,
  statusUpdating,
  onView,
  onEdit,
  onMembers,
  onDelete,
  onCancel,
  onReopen,
  onStatusChange
}) => {
  const [draggingId, setDraggingId] = useState(null)
  const [dropStatusId, setDropStatusId] = useState(null)
  const [pendingMove, setPendingMove] = useState(null)

  if (loading) return <KanbanCardSkeleton columns={Math.max(data.statuses.length, 5)} minWidth={300} />

  const dropProject = (event, destination) => {
    event.preventDefault()
    const project = data.projects.find(item => item.id === draggingId)

    setDraggingId(null)
    setDropStatusId(null)
    if (
      !project ||
      project.status_id === destination.id ||
      !getProjectNextStatuses(project.status?.value).includes(destination.value) ||
      destination.value === 'CANCELLED'
    )
      return
    setPendingMove({ project, destination })
  }

  return (
    <>
      <div className='h-[calc(100vh-225px)] min-h-[455px] overflow-hidden'>
        <div className='no-scrollbar flex h-full items-stretch gap-4 overflow-x-auto overflow-y-hidden py-3'>
          {data.statuses.map(status => {
            const projects = data.projects.filter(project => project.status_id === status.id)

            return (
              <section
                key={status.id}
                className={`flex h-full min-h-0 min-w-[300px] max-w-[330px] flex-1 flex-col overflow-hidden rounded-2xl border border-divider/60 p-3 transition-colors ${dropStatusId === status.id ? 'bg-primaryLighter ring-2 ring-primary' : 'bg-actionHover'}`}
                onDragOver={event => {
                  const draggingProject = data.projects.find(project => project.id === draggingId)

                  if (
                    canChangeStatus &&
                    draggingProject &&
                    getProjectNextStatuses(draggingProject.status?.value).includes(status.value) &&
                    status.value !== 'CANCELLED'
                  ) {
                    event.preventDefault()
                    setDropStatusId(status.id)
                  }
                }}
                onDragLeave={() => setDropStatusId(current => (current === status.id ? null : current))}
                onDrop={event => dropProject(event, status)}
              >
                <div className='sticky top-0 z-10 mb-3 flex shrink-0 items-center justify-between gap-3 bg-transparent'>
                  <Chip size='small' variant='tonal' label={status.label} {...optionChipProps(status)} />
                  <Typography variant='caption' color='text.secondary'>
                    {projects.length}
                  </Typography>
                </div>
                <div className='custom-scrollbar flex min-h-0 flex-1 flex-col space-y-3 overflow-y-auto p-2 pe-1'>
                  {projects.length === 0 ? (
                    <div className='flex min-h-0 flex-1 items-center justify-center rounded border border-dashed border-divider bg-paper p-5 text-center'>
                      <Typography variant='body2' color='text.secondary'>
                        {dictionary.empty.title}
                      </Typography>
                    </div>
                  ) : (
                    projects.map(project => (
                      <Card
                        key={project.id}
                        variant='outlined'
                        draggable={
                          canChangeStatus &&
                          statusUpdating !== project.id &&
                          getProjectNextStatuses(project.status?.value).some(value => value !== 'CANCELLED')
                        }
                        className={`h-auto shrink-0 cursor-pointer rounded-xl border-divider/80 shadow-none transition-opacity ${draggingId === project.id ? 'opacity-40' : ''}`}
                        onDragStart={event => {
                          event.dataTransfer.effectAllowed = 'move'
                          setDraggingId(project.id)
                        }}
                        onDragEnd={() => {
                          setDraggingId(null)
                          setDropStatusId(null)
                        }}
                        onClick={() => onView(project)}
                      >
                        <CardContent className='flex flex-col gap-3'>
                          <div className='flex items-start justify-between gap-2'>
                            <div className='min-is-0'>
                              <Chip size='small' variant='tonal' color='primary' label={project.project_code} />
                              <Typography className='mt-2 line-clamp-2 font-semibold'>{project.title}</Typography>
                              <Typography variant='caption' color='text.secondary' className='block truncate'>
                                {project.client?.company_name || dictionary.common.notAvailable}
                              </Typography>
                            </div>
                            <div onClick={event => event.stopPropagation()}>
                              <EntityActionsMenu
                                locale={locale}
                                moreActionsLabel={dictionary.table.actions}
                                actions={[
                                  {
                                    label: dictionary.actions.view,
                                    icon: 'tabler-eye',
                                    onClick: () => onView(project)
                                  },
                                  canUpdate && {
                                    label: dictionary.actions.edit,
                                    icon: 'tabler-edit',
                                    onClick: () => onEdit(project)
                                  },
                                  canManageMembers && {
                                    label: dictionary.actions.manageMembers,
                                    icon: 'tabler-users-plus',
                                    onClick: () => onMembers(project)
                                  },
                                  canChangeStatus &&
                                    getProjectNextStatuses(project.status?.value).includes('CANCELLED') && {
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
                                statusOptions={
                                  canChangeStatus
                                    ? data.statuses.filter(
                                        option =>
                                          getProjectNextStatuses(project.status?.value).includes(option.value) &&
                                          option.value !== 'CANCELLED'
                                      )
                                    : []
                                }
                                currentStatus={project.status_id}
                                statusDisabled={statusUpdating === project.id}
                                changeStatusLabel={dictionary.actions.changeStatus}
                                onStatusChange={statusId => onStatusChange(project, statusId)}
                              />
                            </div>
                          </div>
                          <div className='flex items-center justify-between gap-2'>
                            <Chip
                              size='small'
                              variant='outlined'
                              label={project.priority.label}
                              {...optionChipProps(project.priority)}
                            />
                            <Typography
                              variant='caption'
                              className={project.is_overdue ? 'font-semibold text-error' : 'text-textSecondary'}
                            >
                              <i className='tabler-calendar-event mie-1 text-[11px]' />
                              {formatDisplayDate(project.end_date, locale)}
                            </Typography>
                          </div>
                          <div>
                            <div className='mb-1 flex justify-between gap-2'>
                              <Typography variant='caption'>
                                {Number(project.estimated_hours || 0) > 0
                                  ? `${Number(project.logged_hours || 0).toFixed(2)} / ${Number(project.estimated_hours || 0).toFixed(2)}h`
                                  : `${Number(project.logged_hours || 0).toFixed(2)}h`}
                              </Typography>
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
                          <div className='flex items-end justify-between gap-2'>
                            <div>
                              <Tooltip title={project.project_manager?.full_name || dictionary.common.unassigned}>
                                <span>
                                  <UserAvatar
                                    user={project.project_manager || { name: dictionary.common.unassigned }}
                                    size={30}
                                  />
                                </span>
                              </Tooltip>
                              {project.members.length > 0 && (
                                <div className='mt-1 flex items-center justify-end gap-1'>
                                  {project.members.slice(0, 2).map(member => (
                                    <Tooltip key={member.id} title={member.staff.full_name}>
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
                              )}
                            </div>
                            {canViewBudget && (
                              <DualCurrencyAmount
                                amount={project.budget}
                                amountBase={project.amount_base}
                                currency={project.currency}
                                exchangeRate={project.exchange_rate}
                                locale={locale}
                                className='items-end'
                              />
                            )}
                          </div>
                        </CardContent>
                      </Card>
                    ))
                  )}
                </div>
              </section>
            )
          })}
        </div>
      </div>
      <ConfirmationDeleteModal
        open={Boolean(pendingMove)}
        title={dictionary.actions.changeStatus}
        message={`${dictionary.actions.changeStatus}: ${pendingMove?.destination?.label || ''}?`}
        confirmText={dictionary.actions.changeStatus}
        cancelText={dictionary.actions.cancel}
        onClose={() => setPendingMove(null)}
        onConfirm={async () => {
          const result = await onStatusChange(pendingMove.project, pendingMove.destination.id)

          if (result === false || result?.success === false) return result

          setPendingMove(null)

          return result
        }}
      />
    </>
  )
}

export default ProjectKanbanView
