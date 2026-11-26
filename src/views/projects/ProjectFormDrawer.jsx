'use client'

import { useEffect, useMemo } from 'react'

import { valibotResolver } from '@hookform/resolvers/valibot'
import Button from '@mui/material/Button'
import IconButton from '@mui/material/IconButton'
import MenuItem from '@mui/material/MenuItem'
import Typography from '@mui/material/Typography'
import { Controller, useForm, useWatch } from 'react-hook-form'
import { toast } from 'sonner'

import CustomTextField from '@core/components/mui/TextField'
import { createProject, updateProject } from '@/actions/projects'
import LoadingButtonContent from '@/components/LoadingButtonContent'
import CustomDatePicker from '@/components/inputs/CustomDatePicker'
import FormModal from '@/components/dialogs/FormModal'
import FormSectionCards from '@/components/forms/FormSectionCards'
import useActiveCountries from '@/hooks/useActiveCountries'
import RichTextEditor from '@/components/forms/RichTextEditor'
import SearchableSelect from '@/components/ui/SearchableSelect'
import { createProjectSchema } from '@/schemas/projects'
import { toDateInputValue } from '@/utils/contractDuration'
import { convertToBaseCurrency, formatCurrency } from '@/utils/formatCurrency'

const defaultOption = options => options.find(option => option.is_default)?.id || options[0]?.id || ''

const emptyValues = options => ({
  title: '',
  description: '',
  client_id: '',
  contract_id: '',
  project_manager_id: '',
  team_ids: [],
  country_id: '',
  priority_id: defaultOption(options.priorities),
  project_area: '',
  project_sponsor: '',
  estimated_hours: '0',
  actual_hours: '0',
  budget: '',
  currency: options.baseCurrency || 'AFN',
  exchange_rate: String(options.exchangeRate || '65'),
  start_date: toDateInputValue(new Date()),
  end_date: toDateInputValue(new Date()),
  actual_end_date: ''
})

const ProjectFormDrawer = ({ open, project, options, locale, dictionary, onClose, onSaved }) => {
  const countries = useActiveCountries(open, options.countries || [])

  const countryOptions = useMemo(
    () =>
      project?.country && !countries.some(item => item.id === project.country.id)
        ? [...countries, { ...project.country, disabled: true }]
        : countries,
    [countries, project]
  )

  const teamOptions = useMemo(() => {
    const activeTeams = options.teams || []
    const activeIds = new Set(activeTeams.map(team => team.id))

    const retainedTeams = (project?.teams || [])
      .map(item => item.team)
      .filter(team => team && !activeIds.has(team.id))

    return [...activeTeams, ...retainedTeams]
  }, [options.teams, project?.teams])

  const {
    control,
    handleSubmit,
    reset,
    setValue,
    formState: { errors, isSubmitting }
  } = useForm({
    resolver: valibotResolver(createProjectSchema(dictionary.validation)),
    defaultValues: emptyValues(options)
  })

  const clientId = useWatch({ control, name: 'client_id' })
  const contractId = useWatch({ control, name: 'contract_id' })
  const budget = useWatch({ control, name: 'budget' })
  const currency = useWatch({ control, name: 'currency' })
  const exchangeRate = useWatch({ control, name: 'exchange_rate' })

  const baseAmount = useMemo(
    () => convertToBaseCurrency(budget, currency, exchangeRate, options.baseCurrency),
    [budget, currency, exchangeRate, options.baseCurrency]
  )

  const contracts = contractId
    ? options.contracts
    : options.contracts.filter(contract => !clientId || contract.client_id === clientId)

  const selectContract = contract => {
    setValue('contract_id', contract?.id || '', { shouldDirty: true, shouldValidate: true })

    if (!contract) {
      setValue('client_id', '', { shouldDirty: true, shouldValidate: true })
      setValue('currency', options.baseCurrency || 'AFN', { shouldDirty: true, shouldValidate: true })
      setValue('exchange_rate', String(options.exchangeRate || '65'), {
        shouldDirty: true,
        shouldValidate: true
      })
      setValue('budget', '', { shouldDirty: true, shouldValidate: true })

      return
    }

    setValue('client_id', contract.client_id || '', { shouldDirty: true, shouldValidate: true })
    setValue('currency', contract.currency || options.baseCurrency || 'AFN', {
      shouldDirty: true,
      shouldValidate: true
    })
    setValue('exchange_rate', String(contract.exchange_rate || options.exchangeRate || '65'), {
      shouldDirty: true,
      shouldValidate: true
    })
    setValue('budget', String(contract.total_amount ?? ''), { shouldDirty: true, shouldValidate: true })
  }

  useEffect(() => {
    if (!open) return
    reset(
      project
        ? {
            title: project.title || '',
            description: project.description || '',
            client_id: project.client_id || '',
            contract_id: project.contract_id || '',
            project_manager_id: project.project_manager_id || '',
            team_ids: project.teams?.map(item => item.team_id) || [],
            country_id: project.country_id || '',
            priority_id: project.priority_id || defaultOption(options.priorities),
            project_area: project.project_area || '',
            project_sponsor: project.project_sponsor || '',
            estimated_hours: String(project.estimated_hours || '0'),
            actual_hours: String(project.actual_hours || '0'),
            budget: String(project.budget || ''),
            currency: project.currency || options.baseCurrency || 'AFN',
            exchange_rate: String(project.exchange_rate || options.exchangeRate || '65'),
            start_date: toDateInputValue(project.start_date),
            end_date: toDateInputValue(project.end_date),
            actual_end_date: toDateInputValue(project.actual_end_date)
          }
        : emptyValues(options)
    )
  }, [open, options, project, reset])

  const submit = async values => {
    const result = project
      ? await updateProject(project.id, { ...values, locale })
      : await createProject({ ...values, locale })

    if (!result.success) return toast.error(result.error || dictionary.messages.operationFailed)
    toast.success(result.message)
    onClose()
    await onSaved(result.data?.id)
  }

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
            value={input.value ?? ''}
            label={label}
            error={Boolean(errors[name])}
            helperText={errors[name]?.message}
          />
        )}
      />
    )
  }

  const select = (name, label, items, required = false) => (
    <Controller
      name={name}
      control={control}
      render={({ field: input }) =>
        name === 'country_id' ? (
          <SearchableSelect
            error={Boolean(errors[name])}
            getOptionDisabled={item => Boolean(item.disabled)}
            getOptionLabel={item => item.label}
            helperText={errors[name]?.message}
            label={label}
            noOptionsText={dictionary.common.noActiveOptions}
            options={items}
            required={required}
            value={input.value || ''}
            onChange={input.onChange}
          />
        ) : (
          <CustomTextField
            {...input}
            select
            required={required}
            value={input.value || ''}
            label={label}
            error={Boolean(errors[name])}
            helperText={errors[name]?.message}
            slotProps={{
              select: {
                displayEmpty: true,
                renderValue: value => items.find(item => item.id === value)?.label || ''
              }
            }}
          >
            {!items.length && (
              <MenuItem disabled value=''>
                {dictionary.common.noActiveOptions}
              </MenuItem>
            )}
            {items.map(item => (
              <MenuItem disabled={item.disabled} key={item.id} value={item.id}>
                {item.label}
              </MenuItem>
            ))}
          </CustomTextField>
        )
      }
    />
  )

  return (
    <FormModal size='4xl' open={open} onClose={isSubmitting ? undefined : onClose}>
      <div className='form-surface-header flex items-start justify-between gap-4 border-be border-divider p-5'>
        <div>
          <Typography variant='h5'>{project ? dictionary.form.editTitle : dictionary.form.addTitle}</Typography>
        </div>
        <IconButton onClick={onClose} disabled={isSubmitting}>
          <i className='tabler-x' />
        </IconButton>
      </div>
      <form className='form-surface-scroll flex flex-1 flex-col gap-5 p-5' onSubmit={handleSubmit(submit)} noValidate>
        <FormSectionCards labels={[dictionary.tabs.general, dictionary.tabs.planning, dictionary.tabs.financial]}>
          <div className='grid grid-cols-12 gap-4 [&>*]:col-span-12 md:[&>*]:col-span-4'>
            {field('title', dictionary.fields.title, { required: true })}
            <Controller
              name='contract_id'
              control={control}
              render={({ field: input }) => (
                <SearchableSelect
                  error={Boolean(errors.contract_id)}
                  getOptionLabel={option => `${option.contract_number} · ${option.title}`}
                  helperText={errors.contract_id?.message}
                  label={dictionary.fields.contract}
                  options={contracts}
                  value={input.value || ''}
                  onChange={(_, selected) => selectContract(selected)}
                />
              )}
            />
            <Controller
              name='client_id'
              control={control}
              render={({ field: input }) => (
                <SearchableSelect
                  disabled={Boolean(contractId)}
                  error={Boolean(errors.client_id)}
                  getOptionLabel={option => option.company_name}
                  helperText={errors.client_id?.message}
                  label={dictionary.fields.client}
                  options={options.clients}
                  required
                  value={input.value || ''}
                  onChange={input.onChange}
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
            <Controller
              name='project_manager_id'
              control={control}
              render={({ field: input }) => (
                <SearchableSelect
                  error={Boolean(errors.project_manager_id)}
                  getOptionLabel={option => option.full_name}
                  helperText={errors.project_manager_id?.message}
                  label={dictionary.fields.manager}
                  options={options.staff}
                  value={input.value || ''}
                  onChange={input.onChange}
                />
              )}
            />
            {select('priority_id', dictionary.fields.priority, options.priorities, true)}
            {select('country_id', dictionary.fields.country, countryOptions)}
          </div>
          <Controller
            name='team_ids'
            control={control}
            render={({ field: input }) => (
              <SearchableSelect
                multiple
                label={dictionary.fields.teams || 'Teams'}
                options={teamOptions}
                value={input.value || []}
                onChange={input.onChange}
                getOptionLabel={team => `${team.name}${team.leader?.full_name ? ` · ${team.leader.full_name}` : ''}`}
                helperText={dictionary.form.teamHelp || 'Team members are added to the project automatically.'}
                error={Boolean(errors.team_ids)}
              />
            )}
          />
          <div className='grid grid-cols-12 gap-4'>
            {field('start_date', dictionary.fields.startDate, {
              type: 'date',
              required: true,
              className: project ? 'col-span-12 md:col-span-4' : 'col-span-12 md:col-span-6',
              slotProps: { inputLabel: { shrink: true } }
            })}
            {field('end_date', dictionary.fields.endDate, {
              type: 'date',
              required: true,
              className: project ? 'col-span-12 md:col-span-4' : 'col-span-12 md:col-span-6',
              slotProps: { inputLabel: { shrink: true } }
            })}
            {project &&
              field('actual_end_date', dictionary.fields.actualEndDate, {
                type: 'date',
                disabled: true,
                className: 'col-span-12 md:col-span-4',
                slotProps: { inputLabel: { shrink: true } }
              })}
          </div>
          <div className='grid grid-cols-12 gap-4 [&>*]:col-span-12 md:[&>*]:col-span-4'>
            {field('estimated_hours', dictionary.fields.estimatedHours, {
              type: 'number',
              inputProps: { min: 0, step: '0.25' }
            })}
            {field('project_area', dictionary.fields.area)}
            {field('project_sponsor', dictionary.fields.sponsor)}
          </div>
          <div className='form-field-full rounded border border-divider p-4'>
            <div className='grid grid-cols-12 gap-4 [&>*]:col-span-12 sm:[&>*]:col-span-6 md:[&>*]:col-span-4'>
              {field('budget', dictionary.fields.budget, {
                required: true,
                type: 'number',
                inputProps: { min: 0, step: '0.01' }
              })}
              <Controller
                name='currency'
                control={control}
                render={({ field: input }) => (
                  <CustomTextField {...input} select required label={dictionary.fields.currency}>
                    <MenuItem value='AFN'>AFN</MenuItem>
                    <MenuItem value='USD'>USD</MenuItem>
                  </CustomTextField>
                )}
              />
              {field('exchange_rate', dictionary.fields.exchangeRate, {
                type: 'number',
                required: true,
                inputProps: { min: 0.0001, step: '0.0001' }
              })}
            </div>
            <div className='mt-3 flex items-center justify-between rounded bg-actionHover px-4 py-3'>
              <Typography variant='body2' color='text.secondary'>
                {dictionary.form.basePreview.replace('{currency}', options.baseCurrency)}
              </Typography>
              <Typography className='font-semibold text-primary'>
                {formatCurrency(baseAmount, locale, options.baseCurrency)}
              </Typography>
            </div>
          </div>
        </FormSectionCards>
        <div className='form-surface-actions -mx-5 -mb-5 mt-auto flex justify-end gap-3 px-5 pt-5'>
          <Button variant='tonal' color='secondary' onClick={onClose} disabled={isSubmitting}>
            {dictionary.actions.cancel}
          </Button>
          <Button type='submit' variant='contained' disabled={isSubmitting}>
            <LoadingButtonContent loading={isSubmitting} loadingLabel={dictionary.actions.saving}>
              {project ? dictionary.actions.save : dictionary.actions.create}
            </LoadingButtonContent>
          </Button>
        </div>
      </form>
    </FormModal>
  )
}

export default ProjectFormDrawer
