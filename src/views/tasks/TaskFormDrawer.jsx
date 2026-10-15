'use client'

import { useEffect, useMemo } from 'react'

import { valibotResolver } from '@hookform/resolvers/valibot'
import Button from '@mui/material/Button'
import Chip from '@mui/material/Chip'
import Checkbox from '@mui/material/Checkbox'
import FormControlLabel from '@mui/material/FormControlLabel'
import IconButton from '@mui/material/IconButton'
import MenuItem from '@mui/material/MenuItem'
import Typography from '@mui/material/Typography'
import { Controller, useForm, useWatch } from 'react-hook-form'
import { toast } from 'sonner'

import CustomTextField from '@core/components/mui/TextField'
import { createTask, updateTask } from '@/actions/tasks'
import LoadingButtonContent from '@/components/LoadingButtonContent'
import CustomDatePicker from '@/components/inputs/CustomDatePicker'
import FormModal from '@/components/dialogs/FormModal'
import FormSectionCards from '@/components/forms/FormSectionCards'
import RichTextEditor from '@/components/forms/RichTextEditor'
import SearchableSelect from '@/components/ui/SearchableSelect'
import { createTaskSchema } from '@/schemas/tasks'
import { toDateInputValue } from '@/utils/contractDuration'

const defaultOption = options => options.find(option => option.is_default)?.id || options[0]?.id || ''

const emptyValues = (options, defaultProjectId = '') => ({
  title: '',
  project_id: defaultProjectId,
  description: '',
  assignee_ids: [],
  status_id: defaultOption(options.statuses),
  priority_id: defaultOption(options.priorities),
  estimated_hours: '0',
  actual_hours: '0',
  migrate_time_records: false,
  due_date: toDateInputValue(new Date())
})

const TaskFormDrawer = ({
  open,
  task,
  options,
  defaultProjectId = '',
  aboveDialog = false,
  locale,
  dictionary,
  canReassignHistory = false,
  onClose,
  onSaved
}) => {
  const {
    control,
    getValues,
    handleSubmit,
    reset,
    setValue,
    formState: { errors, isSubmitting }
  } = useForm({
    resolver: valibotResolver(createTaskSchema(dictionary.validation)),
    defaultValues: emptyValues(options, defaultProjectId)
  })

  const projectId = useWatch({ control, name: 'project_id' })
  const migrateTimeRecords = useWatch({ control, name: 'migrate_time_records' })
  const watchedAssigneeIds = useWatch({ control, name: 'assignee_ids' })
  const assigneeIds = useMemo(() => watchedAssigneeIds || [], [watchedAssigneeIds])
  const selectedProject = options.projects.find(project => project.id === projectId)

  const projectMemberIds = useMemo(
    () => new Set((selectedProject?.members || []).map(member => member.staff_id)),
    [selectedProject]
  )

  const projectStaff = useMemo(
    () => options.staff.filter(staff => projectMemberIds.has(staff.id)),
    [options.staff, projectMemberIds]
  )

  const availableAssignees = projectId ? projectStaff : options.staff
  const projectChangingWithHistory = Boolean(task?.has_time_history && (task.project_id || '') !== (projectId || ''))

  const today = toDateInputValue(new Date())
  const createdDate = task?.created_at ? toDateInputValue(task.created_at) : today
  const earliestDueDate = createdDate > today ? createdDate : today
  const nestedOverlaySx = aboveDialog ? { zIndex: theme => theme.zIndex.modal + 2 } : undefined

  useEffect(() => {
    if (!open) return
    reset(
      task
        ? {
            title: task.title || '',
            project_id: task.project_id || '',
            description: task.description || '',
            assignee_ids: task.assignees.map(assignee => assignee.staff.id),
            status_id: task.status_id || defaultOption(options.statuses),
            priority_id: task.priority_id || defaultOption(options.priorities),
            estimated_hours: String(task.estimated_hours || '0'),
            actual_hours: String(task.actual_hours || '0'),
            migrate_time_records: false,
            due_date: toDateInputValue(task.due_date)
          }
        : emptyValues(options, defaultProjectId)
    )
  }, [defaultProjectId, open, options, reset, task])

  useEffect(() => {
    if (!open) return

    if (!projectId) return

    const validAssigneeIds = assigneeIds.filter(id => projectMemberIds.has(id))

    if (validAssigneeIds.length !== assigneeIds.length) {
      setValue('assignee_ids', validAssigneeIds, { shouldDirty: true, shouldValidate: true })
    }
  }, [assigneeIds, open, projectId, projectMemberIds, setValue])

  const selectProject = (field, project) => {
    field.onChange(project?.id || '')

    if (!project) return

    const memberIds = new Set((project?.members || []).map(member => member.staff_id))
    const validAssigneeIds = (getValues('assignee_ids') || []).filter(id => memberIds.has(id))

    setValue('assignee_ids', validAssigneeIds, { shouldDirty: true, shouldValidate: true })
  }

  const submit = async values => {
    const result = task ? await updateTask(task.id, { ...values, locale }) : await createTask({ ...values, locale })

    if (!result.success) return toast.error(result.error || dictionary.messages.operationFailed)
    toast.success(result.message)
    onClose()
    await onSaved(result.data?.id)
  }

  const requiredFields = new Set(['title', 'status_id', 'priority_id'])

  const field = (name, label, props = {}) => {
    const FieldComponent = props.type === 'date' ? CustomDatePicker : CustomTextField
    const resolvedProps = props.type === 'date' ? { ...props, type: undefined, locale } : props

    return (
      <Controller
        name={name}
        control={control}
        render={({ field: input }) => (
          <FieldComponent
            {...input}
            {...resolvedProps}
            required={requiredFields.has(name)}
            value={input.value ?? ''}
            label={label}
            error={Boolean(errors[name])}
            helperText={errors[name]?.message || resolvedProps.helperText}
          />
        )}
      />
    )
  }

  const select = (name, label, items) => (
    <Controller
      name={name}
      control={control}
      render={({ field: input }) => (
        <CustomTextField
          {...input}
          select
          required={requiredFields.has(name)}
          value={input.value || ''}
          label={label}
          error={Boolean(errors[name])}
          helperText={errors[name]?.message}
          slotProps={{
            select: {
              displayEmpty: true,
              renderValue: value => items.find(item => item.id === value)?.label || '',
              MenuProps: nestedOverlaySx ? { sx: nestedOverlaySx } : undefined
            }
          }}
        >
          {items.map(item => (
            <MenuItem key={item.id} value={item.id}>
              {item.label}
            </MenuItem>
          ))}
        </CustomTextField>
      )}
    />
  )

  return (
    <FormModal
      size='4xl'
      open={open}
      onClose={isSubmitting ? undefined : onClose}
      sx={aboveDialog ? { zIndex: theme => theme.zIndex.modal + 1 } : undefined}
    >
      <div className='form-surface-header flex items-start justify-between gap-4 border-be border-divider p-5'>
        <div>
          <Typography variant='h5'>{task ? dictionary.form.editTitle : dictionary.form.addTitle}</Typography>
          <Typography color='text.secondary'>{dictionary.form.description}</Typography>
        </div>
        <IconButton onClick={onClose} disabled={isSubmitting}>
          <i className='tabler-x' />
        </IconButton>
      </div>
      <form className='form-surface-scroll flex flex-1 flex-col gap-5 p-5' onSubmit={handleSubmit(submit)} noValidate>
        <FormSectionCards labels={[dictionary.tabs.general, dictionary.tabs.planning]}>
          <div className='form-field-full grid grid-cols-12 gap-4 [&>*]:col-span-12 md:[&>*]:col-span-4'>
            {field('title', dictionary.fields.title)}
            <Controller
              name='project_id'
              control={control}
              render={({ field: input }) => (
                <SearchableSelect
                  slotProps={nestedOverlaySx ? { popper: { sx: nestedOverlaySx } } : undefined}
                  error={Boolean(errors.project_id)}
                  getOptionLabel={option => `${option.project_code} · ${option.title}`}
                  helperText={errors.project_id?.message}
                  label={`${dictionary.fields.project} (${dictionary.common.optional})`}
                  options={options.projects}
                  value={input.value || ''}
                  onChange={(_, selected) => selectProject(input, selected)}
                />
              )}
            />
            {projectChangingWithHistory && (
              <div className='col-span-12'>
                {canReassignHistory ? (
                  <Controller
                    name='migrate_time_records'
                    control={control}
                    render={({ field }) => (
                      <FormControlLabel
                        control={<Checkbox checked={Boolean(field.value)} onChange={event => field.onChange(event.target.checked)} />}
                        label={dictionary.form.migrateTimeRecords}
                      />
                    )}
                  />
                ) : (
                  <Typography variant='body2' color='error'>
                    {dictionary.form.historyMoveRestricted}
                  </Typography>
                )}
                {canReassignHistory && !migrateTimeRecords && (
                  <Typography variant='caption' color='text.secondary' className='block'>
                    {dictionary.form.migrateTimeRecordsHint}
                  </Typography>
                )}
              </div>
            )}
            <Controller
              name='assignee_ids'
              control={control}
              render={({ field: input }) => (
                <SearchableSelect
                  slotProps={nestedOverlaySx ? { popper: { sx: nestedOverlaySx } } : undefined}
                  multiple
                  error={Boolean(errors.assignee_ids)}
                  getOptionLabel={option => option.full_name}
                  helperText={
                    errors.assignee_ids?.message ||
                    (projectId && projectStaff.length === 0
                      ? dictionary.placeholders.noProjectStaff
                      : !projectId && options.staff.length === 0
                        ? dictionary.placeholders.noActiveStaff
                        : undefined)
                  }
                  label={dictionary.fields.assignees}
                  options={availableAssignees}
                  value={input.value || []}
                  onChange={input.onChange}
                  renderTags={(values, getTagProps) =>
                    values.map((value, index) => {
                      const { key, ...tagProps } = getTagProps({ index })

                      return <Chip key={key || value.id} size='small' label={value.full_name} {...tagProps} />
                    })
                  }
                />
              )}
            />
          </div>
          <Controller
            name='description'
            control={control}
            render={({ field: input }) => (
              <RichTextEditor
                className='form-field-full'
                compact
                {...input}
                value={input.value || ''}
                label={dictionary.fields.description}
                error={Boolean(errors.description)}
                helperText={errors.description?.message}
              />
            )}
          />
          <div className='grid grid-cols-12 gap-4 [&>*]:col-span-12 md:[&>*]:col-span-4'>
            {select('priority_id', dictionary.fields.priority, options.priorities)}
            {field('estimated_hours', dictionary.fields.estimatedHours, {
              type: 'number',
              inputProps: { min: 0, step: '0.25' }
            })}
            {field('due_date', dictionary.fields.dueDate, {
              type: 'date',
              inputProps: { min: earliestDueDate },
              slotProps: { inputLabel: { shrink: true } }
            })}
          </div>
          {task && (
            <div className='col-span-12 grid grid-cols-12 gap-4 [&>*]:col-span-12'>
              {field('actual_hours', dictionary.fields.actualHours, {
                type: 'number',
                disabled: true,
                helperText: dictionary.form.actualHoursLocked,
                inputProps: { min: 0, step: '0.25' }
              })}
            </div>
          )}
        </FormSectionCards>
        <div className='form-surface-actions -mx-5 -mb-5 mt-auto flex justify-end gap-3 px-5 pt-5'>
          <Button variant='tonal' color='secondary' onClick={onClose} disabled={isSubmitting}>
            {dictionary.actions.cancel}
          </Button>
          <Button type='submit' variant='contained' disabled={isSubmitting}>
            <LoadingButtonContent loading={isSubmitting} loadingLabel={dictionary.actions.saving}>
              {task ? dictionary.actions.save : dictionary.actions.create}
            </LoadingButtonContent>
          </Button>
        </div>
      </form>
    </FormModal>
  )
}

export default TaskFormDrawer
