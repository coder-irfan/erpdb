'use client'

import { useEffect, useState } from 'react'

import TabContext from '@mui/lab/TabContext'
import TabPanel from '@mui/lab/TabPanel'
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
import Tab from '@mui/material/Tab'
import Tooltip from '@mui/material/Tooltip'
import Typography from '@mui/material/Typography'

import TabList from '@core/components/mui/TabList'
import { getTaskDetail } from '@/actions/tasks'
import UserAvatar from '@/components/common/UserAvatar'
import DetailSkeleton from '@/components/dialogs/DetailSkeleton'
import { formatDisplayDate } from '@/utils/afghanDate'
import { sanitizeRichText } from '@/utils/richText'

import { optionChipProps } from './taskUi'
import TaskCollaborationPanels from './TaskCollaborationPanels'

const Item = ({ label, value }) => (
  <div>
    <Typography variant='caption' color='text.secondary'>
      {label}
    </Typography>
    <Typography className='mt-1 break-words'>{value || '—'}</Typography>
  </div>
)

const TaskDetailModal = ({
  open,
  taskId,
  locale,
  dictionary,
  canUpdate,
  canLogHours,
  detailPermissions,
  collaborationPermissions,
  refreshKey,
  onClose,
  onEdit,
  onLogHours
}) => {
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [task, setTask] = useState(null)
  const [activeTab, setActiveTab] = useState('overview')
  const [collaborationVersion, setCollaborationVersion] = useState(0)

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

  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth='md' PaperProps={{ className: 'flex max-h-[calc(100dvh-1.5rem)] flex-col sm:max-h-[calc(100dvh-3rem)]' }}>
      <DialogTitle className='flex items-start justify-between gap-4'>
        <div className='min-is-0'>
          <div className='flex flex-wrap items-center gap-2'>
            <Typography variant='h5' className='truncate'>
              {task?.title || dictionary.detail.title}
            </Typography>
            {task && <Chip size='small' variant='tonal' label={task.status.label} {...optionChipProps(task.status)} />}
          </div>
          <Typography color='text.secondary'>
            {task
              ? task.project
                ? `${task.project.project_code} · ${task.project.title}`
                : dictionary.common.noProject
              : dictionary.common.loading}
          </Typography>
        </div>
        <div className='flex shrink-0 items-center gap-1'>
          {canLogHours && task && (
            <Button
              size='small'
              variant='tonal'
              startIcon={<i className='tabler-clock-plus' />}
              onClick={() => onLogHours(task)}
            >
              {dictionary.actions.logHours}
            </Button>
          )}
          {canUpdate && task && (
            <Button className='detail-dialog-action' size='small' variant='tonal' startIcon={<i className='tabler-edit' />} onClick={() => onEdit(task)}>
              {dictionary.actions.edit}
            </Button>
          )}
          <IconButton onClick={onClose}>
            <i className='tabler-x' />
          </IconButton>
        </div>
      </DialogTitle>
      <DialogContent dividers className='flex min-h-0 flex-1 flex-col overflow-hidden !p-0'>
        {loading ? (
          <div className='p-6'>
            <DetailSkeleton />
          </div>
        ) : error ? (
          <div className='p-6'>
            <Alert severity='error'>{error}</Alert>
          </div>
        ) : task ? (
          <TabContext value={activeTab}>
            <div className='shrink-0 border-b border-divider px-4 sm:px-5'>
              <TabList
                variant='scrollable'
                onChange={(_, value) => setActiveTab(value)}
                aria-label={tabs.label}
                sx={{ minHeight: 52, '& .MuiTabs-flexContainer': { gap: { xs: 0.5, sm: 1 } }, '& .MuiTab-root': { minHeight: 52, minWidth: 'auto', px: { xs: 1.5, sm: 2.25 } } }}
              >
                <Tab
                  value='overview'
                  icon={<i className='tabler-layout-dashboard' />}
                  iconPosition='start'
                  label={tabs.overview || dictionary.detail.overview}
                />
                {(detailPermissions.subtasks || detailPermissions.attachments) && (
                  <Tab
                    value='resources'
                    icon={<i className='tabler-list-check' />}
                    iconPosition='start'
                    label={tabs.resources}
                  />
                )}
                {detailPermissions.comments && (
                  <Tab
                    value='discussion'
                    icon={<i className='tabler-messages' />}
                    iconPosition='start'
                    label={tabs.discussion || dictionary.collaboration.comments}
                  />
                )}
              </TabList>
            </div>

            <TabPanel value='overview' className='grow overflow-y-auto !p-4'>
              <div className='grid grid-cols-1 gap-4 md:grid-cols-2'>
                <Card className='bg-actionHover shadow-none md:col-span-2'>
                  <CardContent>
                    <div className='mb-4 flex items-center justify-between gap-3'>
                      <Typography variant='h6'>{dictionary.fields.description}</Typography>
                      <Chip
                        size='small'
                        variant='tonal'
                        label={task.priority.label}
                        {...optionChipProps(task.priority)}
                      />
                    </div>
                    {task.description ? (
                      <div
                        className='text-textSecondary [&_a]:text-primary [&_a]:underline [&_li]:mb-1 [&_ol]:list-decimal [&_ol]:pis-6 [&_pre]:overflow-x-auto [&_pre]:rounded [&_pre]:bg-actionHover [&_pre]:p-3 [&_ul]:list-disc [&_ul]:pis-6 [&_ul[data-type=taskList]]:list-none [&_ul[data-type=taskList]]:pis-0'
                        dangerouslySetInnerHTML={{ __html: sanitizeRichText(task.description) }}
                      />
                    ) : (
                      <Typography color='text.secondary'>—</Typography>
                    )}
                  </CardContent>
                </Card>

                <Card className='bg-actionHover shadow-none'>
                  <CardContent>
                    <div className='mb-4 flex flex-wrap items-center justify-between gap-2'>
                      <Typography variant='h6'>{dictionary.detail.schedule}</Typography>
                      {task.scope_completed && (
                        <Chip size='small' variant='tonal' color='success' label={dictionary.common.scopeCompleted} />
                      )}
                    </div>
                    <div className='grid grid-cols-2 gap-4'>
                      <Item
                        label={dictionary.fields.dueDate}
                        value={task.due_date ? formatDisplayDate(task.due_date, locale) : dictionary.common.noDueDate}
                      />
                      <Item
                        label={dictionary.fields.completedAt}
                        value={formatDisplayDate(task.completed_at, locale)}
                      />
                      <Item label={dictionary.fields.estimatedHours} value={`${task.estimated_hours || 0}h`} />
                      <Item label={dictionary.fields.actualHours} value={`${task.actual_hours || 0}h`} />
                    </div>
                    <div className='mt-5 flex flex-wrap items-center justify-between gap-2'>
                      <Typography
                        variant='body2'
                        className='font-medium'
                      >{`${task.actual_hours || '0.00'} / ${task.estimated_hours || '0.00'}h`}</Typography>
                      <Typography variant='caption' color={Number(task.hours_variance) < 0 ? 'error' : 'success.main'}>
                        {Number(task.hours_variance) >= 0
                          ? dictionary.common.hoursSaved.replace('{hours}', Number(task.hours_variance).toFixed(2))
                          : dictionary.common.hoursOver.replace(
                              '{hours}',
                              Math.abs(Number(task.hours_variance)).toFixed(2)
                            )}
                      </Typography>
                      <Typography variant='caption' color='text.secondary'>
                        {task.progress}%
                      </Typography>
                    </div>
                    <LinearProgress
                      variant='determinate'
                      value={Math.min(100, task.progress)}
                      color={task.progress > 100 ? 'error' : 'primary'}
                      className='mt-2 bs-2 rounded'
                    />
                  </CardContent>
                </Card>

                <Card className='bg-actionHover shadow-none'>
                  <CardContent>
                    <Typography variant='h6' className='mb-4'>
                      {dictionary.detail.people}
                    </Typography>
                    {task.assignees.length ? (
                      <>
                        <AvatarGroup max={8} className='mb-4 justify-end'>
                          {task.assignees.map(assignee => (
                            <Tooltip
                              key={assignee.id}
                              title={`${assignee.staff.full_name} · ${assignee.staff.position}`}
                            >
                              <UserAvatar user={assignee.staff} size={40} />
                            </Tooltip>
                          ))}
                        </AvatarGroup>
                        <Typography variant='body2' color='text.secondary'>
                          {task.assignees.map(assignee => assignee.staff.full_name).join(', ')}
                        </Typography>
                      </>
                    ) : (
                      <Typography color='text.secondary'>{dictionary.common.unassigned}</Typography>
                    )}
                    <div className='mt-5 grid grid-cols-2 gap-4'>
                      <Item label={dictionary.fields.createdBy} value={task.created_by?.full_name} />
                      <Item label={dictionary.detail.created} value={formatDisplayDate(task.created_at, locale)} />
                    </div>
                  </CardContent>
                </Card>
              </div>
            </TabPanel>

            {(detailPermissions.subtasks || detailPermissions.attachments) && (
              <TabPanel value='resources' className='grow overflow-y-auto !p-4'>
                <TaskCollaborationPanels
                  section='resources'
                  task={task}
                  locale={locale}
                  dictionary={dictionary}
                  detailPermissions={detailPermissions}
                  collaborationPermissions={collaborationPermissions}
                  onChanged={() => setCollaborationVersion(value => value + 1)}
                />
              </TabPanel>
            )}

            {detailPermissions.comments && (
              <TabPanel value='discussion' className='grow overflow-y-auto !p-4'>
                <TaskCollaborationPanels
                  section='discussion'
                  task={task}
                  locale={locale}
                  dictionary={dictionary}
                  detailPermissions={detailPermissions}
                  collaborationPermissions={collaborationPermissions}
                  onChanged={() => setCollaborationVersion(value => value + 1)}
                />
              </TabPanel>
            )}
          </TabContext>
        ) : null}
      </DialogContent>
    </Dialog>
  )
}

export default TaskDetailModal
