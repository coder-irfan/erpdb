'use client'

import { useEffect, useState } from 'react'

import Alert from '@mui/material/Alert'
import AvatarGroup from '@mui/material/AvatarGroup'
import Button from '@mui/material/Button'
import Card from '@mui/material/Card'
import CardContent from '@mui/material/CardContent'
import Chip from '@mui/material/Chip'
import Dialog from '@mui/material/Dialog'
import DialogContent from '@mui/material/DialogContent'
import DialogTitle from '@mui/material/DialogTitle'
import IconButton from '@mui/material/IconButton'
import LinearProgress from '@mui/material/LinearProgress'
import Menu from '@mui/material/Menu'
import MenuItem from '@mui/material/MenuItem'
import Tooltip from '@mui/material/Tooltip'
import Typography from '@mui/material/Typography'

import { getTaskDetail } from '@/actions/tasks'
import UserAvatar from '@/components/common/UserAvatar'
import DetailSkeleton from '@/components/dialogs/DetailSkeleton'
import ResponsiveDetailTabs from '@/components/tabs/ResponsiveDetailTabs'
import { formatDisplayDate } from '@/utils/afghanDate'
import { sanitizeRichText } from '@/utils/richText'
import { canReopenTask, getTaskNextStatuses } from '@/libs/taskLifecycle'

import { optionChipProps } from './taskUi'
import TaskCollaborationPanels from './TaskCollaborationPanels'
import TaskTimeLogCorrectionDialog from './TaskTimeLogCorrectionDialog'

const DetailItem = ({ label, value, valueClassName = '' }) => (
  <div className='min-is-0'>
    <Typography variant='caption' color='text.secondary' className='block font-medium'>
      {label}
    </Typography>
    <Typography className={`mt-1 break-words font-medium ${valueClassName}`.trim()}>{value || '—'}</Typography>
  </div>
)

const TaskDetailModal = ({
  open,
  taskId,
  locale,
  dictionary,
  canUpdate,
  canLogHours,
  canCorrectTimeLogs = false,
  statusOptions = [],
  statusUpdating,
  detailPermissions,
  collaborationPermissions,
  refreshKey,
  onClose,
  onEdit,
  onLogHours,
  onStatusChange,
  onReopen,
  onTimeLogChanged
}) => {
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [task, setTask] = useState(null)
  const [activeTab, setActiveTab] = useState('overview')
  const [collaborationVersion, setCollaborationVersion] = useState(0)
  const [statusAnchor, setStatusAnchor] = useState(null)
  const [timeLogToCorrect, setTimeLogToCorrect] = useState(null)

  useEffect(() => {
    if (open) setActiveTab('overview')
  }, [open, taskId])

  useEffect(() => {
    if (!open || !taskId) return
    let active = true

    const load = async () => {
      setLoading(true)
      setError('')
      const result = await getTaskDetail(taskId, { locale })

      if (!active) return
      if (result.success) setTask(result.data)
      else setError(result.error || dictionary.messages.detailLoadFailed)
      setLoading(false)
    }

    load()

    const interval = setInterval(async () => {
      const result = await getTaskDetail(taskId, { locale })

      if (active && result.success) setTask(result.data)
    }, 8000)

    return () => {
      active = false
      clearInterval(interval)
    }
  }, [collaborationVersion, dictionary.messages.detailLoadFailed, locale, open, refreshKey, taskId])

  const tabs = dictionary.detail.tabs || {}
  const nextStatusOptions = task ? statusOptions.filter(status => getTaskNextStatuses(task.status?.value).includes(status.value)) : []
  const canChangeStatus = nextStatusOptions.length > 0
  const isStatusUpdating = statusUpdating === task?.id
  const statusLabel = status => dictionary.optionLabels?.status?.[status?.value] || status?.label

  const effortText = task?.has_estimate
    ? `${task.actual_hours || '0.00'} / ${task.estimated_hours || '0.00'}h`
    : `${task?.actual_hours || '0.00'}h · ${dictionary.common.noEstimate}`

  const changeStatus = async statusId => {
    setStatusAnchor(null)
    await onStatusChange?.(task, statusId)
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      fullWidth
      maxWidth='md'
      slotProps={{ paper: { className: 'flex max-h-[calc(100dvh-1.5rem)] flex-col rounded-2xl sm:max-h-[calc(100dvh-3rem)]' } }}
    >
      <DialogTitle className='flex items-start justify-between gap-3 px-4 py-4 sm:px-6 sm:py-5'>
        <div className='min-is-0'>
          <Typography variant='h6' className='font-semibold'>
            {dictionary.detail.title}
          </Typography>
          <Typography variant='body2' color='text.secondary' className='mt-0.5'>
            {dictionary.form.description}
          </Typography>
        </div>
        <IconButton onClick={onClose} aria-label={dictionary.actions.close}>
          <i className='tabler-x' />
        </IconButton>
      </DialogTitle>
      <DialogContent dividers className='min-h-0 flex-1 overflow-y-auto overscroll-contain bg-backgroundDefault/40 px-3 py-4 sm:px-6 sm:py-5'>
        {loading ? (
          <DetailSkeleton />
        ) : error ? (
          <Alert severity='error'>{error}</Alert>
        ) : task ? (
          <div className='flex flex-col gap-4 sm:gap-5'>
            <div className='flex items-start justify-between gap-3 rounded-2xl border border-divider/70 bg-backgroundPaper p-4 shadow-sm sm:p-5'>
              <div className='flex min-is-0 flex-1 items-center gap-3'>
                <span className='flex size-14 shrink-0 items-center justify-center rounded-2xl bg-primaryLighter text-primary sm:size-16'>
                  <i className='tabler-checkbox text-3xl' />
                </span>
                <div className='min-is-0'>
                  <Typography variant='h5' className='truncate font-semibold sm:text-2xl'>
                    {task.title}
                  </Typography>
                  <Typography variant='body2' color='text.secondary' className='mt-0.5 truncate'>
                    {task.project ? `${task.project.project_code} · ${task.project.title}` : dictionary.common.noProject}
                  </Typography>
                  <div className='mt-2 flex flex-wrap gap-2'>
                    <Chip size='small' variant='tonal' label={statusLabel(task.status)} {...optionChipProps(task.status)} />
                    <Chip size='small' variant='tonal' label={task.priority.label} {...optionChipProps(task.priority)} />
                    {task.is_overdue && <Chip size='small' variant='tonal' color='error' icon={<i className='tabler-alert-triangle' />} label={dictionary.common.overdue} />}
                  </div>
                </div>
              </div>
              <div className='flex shrink-0 items-start gap-1'>
                {canChangeStatus && (
                  <Button
                    className='detail-dialog-action !min-w-8 !px-2 [&_.MuiButton-startIcon]:!m-0 sm:!px-3 sm:[&_.MuiButton-startIcon]:mie-2'
                    size='small'
                    variant='tonal'
                    color='secondary'
                    disabled={isStatusUpdating}
                    aria-label={dictionary.actions.changeStatus}
                    startIcon={<i className='tabler-arrows-exchange' />}
                    onClick={event => setStatusAnchor(event.currentTarget)}
                  >
                    <span className='hidden sm:inline'>{dictionary.actions.changeStatus}</span>
                  </Button>
                )}
                {canReopenTask(task.status.value) && onReopen && (
                  <Button
                    className='detail-dialog-action !min-w-8 !px-2 [&_.MuiButton-startIcon]:!m-0 sm:!px-3 sm:[&_.MuiButton-startIcon]:mie-2'
                    size='small'
                    variant='tonal'
                    color='secondary'
                    aria-label={dictionary.actions.reopenTask}
                    startIcon={<i className='tabler-refresh' />}
                    onClick={() => onReopen(task)}
                  >
                    <span className='hidden sm:inline'>{dictionary.actions.reopenTask}</span>
                  </Button>
                )}
                {canLogHours && task.project && !['COMPLETED', 'CANCELLED', 'ARCHIVED'].includes(task.status.value) && ['PLANNING', 'IN_PROGRESS', 'ON_HOLD'].includes(task.project.status?.value) && (
                  <Button className='detail-dialog-action !min-w-8 !px-2 [&_.MuiButton-startIcon]:!m-0 sm:!px-3 sm:[&_.MuiButton-startIcon]:mie-2' size='small' variant='tonal' aria-label={dictionary.actions.logHours} startIcon={<i className='tabler-clock-plus' />} onClick={() => onLogHours(task)}>
                    <span className='hidden sm:inline'>{dictionary.actions.logHours}</span>
                  </Button>
                )}
                {canUpdate && (
                  <Button className='detail-dialog-action !min-w-8 !px-2 [&_.MuiButton-startIcon]:!m-0 sm:!px-3 sm:[&_.MuiButton-startIcon]:mie-2' size='small' variant='tonal' aria-label={dictionary.actions.edit} startIcon={<i className='tabler-edit' />} onClick={() => onEdit(task)}>
                    <span className='hidden sm:inline'>{dictionary.actions.edit}</span>
                  </Button>
                )}
              </div>
            </div>

            <Menu anchorEl={statusAnchor} open={Boolean(statusAnchor)} onClose={() => setStatusAnchor(null)}>
              {nextStatusOptions.map(status => (
                <MenuItem key={status.id} selected={status.id === task.status_id} onClick={() => changeStatus(status.id)}>
                  <Chip size='small' variant='tonal' label={statusLabel(status)} {...optionChipProps(status)} />
                </MenuItem>
              ))}
            </Menu>

            <ResponsiveDetailTabs
              value={activeTab}
              onChange={setActiveTab}
              tabs={[
                { value: 'overview', icon: <i className='tabler-layout-dashboard' />, label: tabs.overview || dictionary.detail.overview },
                (detailPermissions.subtasks || detailPermissions.attachments) && { value: 'resources', icon: <i className='tabler-list-check' />, label: tabs.resources },
                detailPermissions.comments && { value: 'discussion', icon: <i className='tabler-messages' />, label: tabs.discussion || dictionary.collaboration.comments }
              ].filter(Boolean)}
            />

            {activeTab === 'overview' && (
              <div className='flex flex-col gap-3 sm:gap-4'>
                <Card className='rounded-2xl border border-divider/70 bg-backgroundPaper shadow-sm'>
                  <CardContent className='p-3.5 sm:p-5'>
                    <div className='mb-4 flex items-center gap-3'>
                      <span className='flex size-10 items-center justify-center rounded bg-primaryLighter text-primary'>
                        <i className='tabler-file-description text-xl' />
                      </span>
                      <Typography variant='h6'>{dictionary.fields.description}</Typography>
                    </div>
                    {task.description ? (
                      <div className='text-textSecondary [&_a]:text-primary [&_a]:underline [&_li]:mb-1 [&_ol]:list-decimal [&_ol]:pis-6 [&_pre]:overflow-x-auto [&_pre]:rounded [&_pre]:bg-actionHover [&_pre]:p-3 [&_ul]:list-disc [&_ul]:pis-6 [&_ul[data-type=taskList]]:list-none [&_ul[data-type=taskList]]:pis-0' dangerouslySetInnerHTML={{ __html: sanitizeRichText(task.description) }} />
                    ) : (
                      <Typography color='text.secondary'>—</Typography>
                    )}
                  </CardContent>
                </Card>

                {task.time_logs.length > 0 && (
                  <Card className='rounded-2xl border border-divider/70 bg-backgroundPaper shadow-sm'>
                    <CardContent className='p-3.5 sm:p-5'>
                      <div className='mb-3 flex items-center gap-3'>
                        <span className='flex size-10 items-center justify-center rounded bg-infoLighter text-info'><i className='tabler-clock-check text-xl' /></span>
                        <Typography variant='h6'>{dictionary.detail.timeAudit}</Typography>
                      </div>
                      <div className='flex flex-col gap-2'>
                        {task.time_logs.map(log => (
                          <div key={log.id} className='flex flex-wrap items-center justify-between gap-3 rounded-xl border border-divider/70 p-3'>
                            <div>
                              <Typography variant='body2' className='font-medium'>{log.staff?.full_name || '—'} · {log.worked_hours}h</Typography>
                              <Typography variant='caption' color='text.secondary'>{formatDisplayDate(log.work_date, locale)}{log.notes ? ` · ${log.notes}` : ''}</Typography>
                              {log.is_reversed && <Typography variant='caption' color='error' className='block'>{dictionary.timeCorrection?.reversed || 'Reversed'}{log.correction_reason ? ` · ${log.correction_reason}` : ''}</Typography>}
                            </div>
                            {canCorrectTimeLogs && !log.is_reversed && (
                              <Button size='small' variant='tonal' color='secondary' onClick={() => setTimeLogToCorrect(log)}>
                                {dictionary.actions.correctTimeLog || 'Correct time'}
                              </Button>
                            )}
                          </div>
                        ))}
                      </div>
                    </CardContent>
                  </Card>
                )}

                <Card className='rounded-2xl border border-divider/70 bg-backgroundPaper shadow-sm'>
                  <CardContent className='p-3.5 sm:p-5'>
                    <div className='mb-4 flex items-center gap-3'>
                      <span className='flex size-10 items-center justify-center rounded bg-primaryLighter text-primary'>
                        <i className='tabler-briefcase text-xl' />
                      </span>
                      <Typography variant='h6'>{dictionary.filters.project}</Typography>
                    </div>
                    {task.project ? (
                      <div className='flex items-center gap-3 rounded-xl border border-divider/70 bg-actionHover p-3'>
                        <span className='flex size-9 shrink-0 items-center justify-center rounded-lg bg-primaryLighter text-primary'><i className='tabler-folder text-xl' /></span>
                        <div className='min-is-0'>
                          <Typography color='primary' className='font-semibold'>{task.project.project_code}</Typography>
                          <Typography variant='body2' className='truncate'>{task.project.title}</Typography>
                        </div>
                      </div>
                    ) : (
                      <Typography color='text.secondary'>{dictionary.common.noProject}</Typography>
                    )}
                  </CardContent>
                </Card>

                <div className='grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4'>
                  <Card className='rounded-2xl border border-divider/70 bg-backgroundPaper shadow-sm'>
                    <CardContent className='p-3.5 sm:p-5'>
                      <div className='mb-4 flex items-center justify-between gap-3'>
                        <div className='flex items-center gap-3'>
                          <span className='flex size-10 items-center justify-center rounded bg-infoLighter text-info'><i className='tabler-calendar-event text-xl' /></span>
                          <Typography variant='h6'>{dictionary.detail.schedule}</Typography>
                        </div>
                        {task.is_overdue && <Chip size='small' variant='tonal' color='error' label={dictionary.common.overdue} />}
                      </div>
                      <div className='grid grid-cols-2 gap-3'>
                        <DetailItem label={dictionary.fields.dueDate} value={task.due_date ? formatDisplayDate(task.due_date, locale) : dictionary.common.noDueDate} valueClassName={task.is_overdue ? 'text-error' : ''} />
                        <DetailItem label={dictionary.fields.completedAt} value={task.completed_at ? formatDisplayDate(task.completed_at, locale) : '—'} />
                        <DetailItem label={dictionary.detail.created} value={formatDisplayDate(task.created_at, locale)} />
                        <DetailItem label={dictionary.detail.updated} value={formatDisplayDate(task.updated_at, locale)} />
                      </div>
                    </CardContent>
                  </Card>

                  <Card className='rounded-2xl border border-divider/70 bg-backgroundPaper shadow-sm'>
                    <CardContent className='p-3.5 sm:p-5'>
                      <div className='mb-4 flex items-center gap-3'>
                        <span className='flex size-10 items-center justify-center rounded bg-successLighter text-success'><i className='tabler-clock text-xl' /></span>
                        <div>
                          <Typography variant='h6'>{dictionary.table.hours}</Typography>
                          <Typography variant='caption' color='text.secondary'>{effortText}</Typography>
                        </div>
                      </div>
                      <div className='mb-2 flex items-center justify-between gap-3'>
                        <Typography variant='body2' className='font-medium'>{dictionary.fields.actualHours}</Typography>
                        {task.has_estimate && <Typography variant='body2' color={task.progress > 100 ? 'error' : 'text.secondary'}>{task.progress}%</Typography>}
                      </div>
                      {task.has_estimate && <LinearProgress variant='determinate' value={Math.min(100, task.progress)} color={task.progress > 100 ? 'error' : 'primary'} className='bs-2 rounded' />}
                      <div className='mt-4 grid grid-cols-2 gap-3'>
                        <DetailItem label={dictionary.fields.estimatedHours} value={task.has_estimate ? `${task.estimated_hours || 0}h` : dictionary.common.noEstimate} />
                        <DetailItem label={dictionary.fields.actualHours} value={`${task.actual_hours || 0}h`} />
                      </div>
                    </CardContent>
                  </Card>
                </div>

                <Card className='rounded-2xl border border-divider/70 bg-backgroundPaper shadow-sm'>
                  <CardContent className='p-3.5 sm:p-5'>
                    <div className='mb-4 flex items-center justify-between gap-3'>
                      <div className='flex items-center gap-3'>
                        <span className='flex size-10 items-center justify-center rounded bg-secondaryLighter text-secondary'><i className='tabler-list-check text-xl' /></span>
                        <Typography variant='h6'>{tabs.resources}</Typography>
                      </div>
                      <Chip size='small' variant='tonal' color={task.subtask_summary.total && task.subtask_summary.completed === task.subtask_summary.total ? 'success' : 'secondary'} label={`${task.subtask_summary.completed}/${task.subtask_summary.total}`} />
                    </div>
                    {task.subtask_summary.total ? (
                      <>
                        <div className='mb-2 flex justify-between gap-3'>
                          <Typography variant='body2' color='text.secondary'>{dictionary.collaboration.progress.replace('{completed}', task.subtask_summary.completed).replace('{total}', task.subtask_summary.total)}</Typography>
                          <Typography variant='body2' className='font-medium'>{task.subtask_summary.percentage}%</Typography>
                        </div>
                        <LinearProgress variant='determinate' color='secondary' value={task.subtask_summary.percentage} className='bs-2 rounded' />
                      </>
                    ) : (
                      <Typography color='text.secondary'>{dictionary.collaboration.noSubtasks}</Typography>
                    )}
                  </CardContent>
                </Card>

                <Card className='rounded-2xl border border-divider/70 bg-backgroundPaper shadow-sm'>
                  <CardContent className='p-3.5 sm:p-5'>
                    <div className='mb-4 flex items-center gap-3'>
                      <span className='flex size-10 items-center justify-center rounded bg-infoLighter text-info'><i className='tabler-users text-xl' /></span>
                      <Typography variant='h6'>{dictionary.detail.people}</Typography>
                    </div>
                    {task.assignees.length ? (
                      <>
                        <AvatarGroup max={8} className='mb-4 justify-end'>
                          {task.assignees.map(assignee => <Tooltip key={assignee.id} title={`${assignee.staff.full_name} · ${assignee.staff.position}`}><span><UserAvatar user={assignee.staff} size={40} /></span></Tooltip>)}
                        </AvatarGroup>
                        <Typography variant='body2' color='text.secondary'>{task.assignees.map(assignee => assignee.staff.full_name).join(', ')}</Typography>
                      </>
                    ) : <Typography color='text.secondary'>{dictionary.common.unassigned}</Typography>}
                    <div className='mt-5 grid grid-cols-1 gap-3 border-t border-divider pt-4 sm:grid-cols-2'>
                      <DetailItem label={dictionary.fields.createdBy} value={task.created_by?.full_name} />
                      <DetailItem label={dictionary.detail.created} value={formatDisplayDate(task.created_at, locale)} />
                    </div>
                  </CardContent>
                </Card>
              </div>
            )}

            {activeTab === 'resources' && (detailPermissions.subtasks || detailPermissions.attachments) && (
              <TaskCollaborationPanels section='resources' task={task} locale={locale} dictionary={dictionary} detailPermissions={detailPermissions} collaborationPermissions={collaborationPermissions} onChanged={() => setCollaborationVersion(value => value + 1)} />
            )}
            {activeTab === 'discussion' && detailPermissions.comments && (
              <TaskCollaborationPanels section='discussion' task={task} locale={locale} dictionary={dictionary} detailPermissions={detailPermissions} collaborationPermissions={collaborationPermissions} onChanged={() => setCollaborationVersion(value => value + 1)} />
            )}
          </div>
        ) : null}
      </DialogContent>
      <TaskTimeLogCorrectionDialog
        open={Boolean(timeLogToCorrect)}
        task={task}
        timeLog={timeLogToCorrect}
        locale={locale}
        dictionary={dictionary}
        onClose={() => setTimeLogToCorrect(null)}
        onSaved={async () => {
          setCollaborationVersion(value => value + 1)
          await onTimeLogChanged?.()
        }}
      />
    </Dialog>
  )
}

export default TaskDetailModal
