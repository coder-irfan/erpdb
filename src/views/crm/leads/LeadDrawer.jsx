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
import LoadingButtonContent from '@/components/LoadingButtonContent'
import FormModal from '@/components/dialogs/FormModal'
import FormSectionCards from '@/components/forms/FormSectionCards'
import NativeDateTimeInput from '@/components/inputs/NativeDateTimeInput'
import useActiveCountries from '@/hooks/useActiveCountries'
import SearchableSelect from '@/components/ui/SearchableSelect'
import { hasAgencyServices } from '@/libs/appMode'
import { createLeadSchema } from '@/schemas/crm/leads'

const agencyServicesEnabled = hasAgencyServices()

const REQUIRED_FIELDS = new Set([
  'title',
  'contact_name',
  'email',
  'currency',
  'source_id',
  ...(agencyServicesEnabled ? ['service_type_id'] : [])
])

const EMPTY_FORM = {
  title: '',
  company_name: '',
  contact_name: '',
  email: '',
  phone: '',
  country_id: '',
  source_id: '',
  status_id: '',
  service_type_id: '',
  assigned_to_id: '',
  estimated_value: 0,
  currency: 'AFN',
  exchange_rate: 1,
  next_follow_up_date: '',
  notes: ''
}

const getDefaults = (lead, options, baseCurrency, exchangeRate) =>
  lead
    ? {
        ...EMPTY_FORM,
        ...lead,
        estimated_value: Number(lead.estimated_value || 0),
        exchange_rate: Number(lead.exchange_rate || 1),
        source_id: lead.source_id || '',
        status_id: lead.status_id || '',
        assigned_to_id: lead.assigned_to_id || '',
        country_id: lead.country_id || '',
        next_follow_up_date: lead.next_follow_up_date?.slice(0, 16) || ''
      }
    : {
        ...EMPTY_FORM,
        currency: baseCurrency,
        exchange_rate: Number(exchangeRate || 1),
        status_id: options.statuses.find(item => item.value === 'NEW')?.id || ''
      }

const LeadDrawer = ({ open, lead, options, baseCurrency, exchangeRate, locale, dictionary, onClose, onSaved }) => {
  const countries = useActiveCountries(open, options.countries || [])

  const countryOptions = useMemo(
    () =>
      lead?.country && !countries.some(item => item.id === lead.country.id)
        ? [...countries, { ...lead.country, disabled: true }]
        : countries,
    [countries, lead]
  )

  const {
    control,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting }
  } = useForm({
    resolver: valibotResolver(createLeadSchema(dictionary.validation, { requireService: agencyServicesEnabled })),
    defaultValues: getDefaults(lead, options, baseCurrency, exchangeRate)
  })

  const currency = useWatch({ control, name: 'currency' })

  useEffect(() => {
    if (open) reset(getDefaults(lead, options, baseCurrency, exchangeRate))
  }, [baseCurrency, exchangeRate, lead, open, options, reset])

  const submit = async values => {
    try {
      const response = await fetch(
        lead ? `/api/crm/leads/${lead.id}?locale=${locale}` : `/api/crm/leads?locale=${locale}`,
        {
          method: lead ? 'PUT' : 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(values)
        }
      )

      const result = await response.json()

      if (!response.ok || !result.success) return toast.error(result.error || dictionary.messages.operationFailed)
      toast.success(result.message)
      await onSaved()
      onClose()
    } catch {
      toast.error(dictionary.messages.operationFailed)
    }
  }

  const field = (name, label, props = {}) => {
    const isDateTime = props.mode === 'datetime'
    const FieldComponent = isDateTime ? NativeDateTimeInput : CustomTextField
    const resolvedProps = isDateTime ? { ...props, locale } : props

    return (
      <Controller
        name={name}
        control={control}
        render={({ field: controllerField }) => (
          <FieldComponent
            {...controllerField}
            {...resolvedProps}
            required={REQUIRED_FIELDS.has(name)}
            value={controllerField.value ?? ''}
            label={label}
            error={Boolean(errors[name])}
            helperText={errors[name]?.message}
          />
        )}
      />
    )
  }

  return (
    <FormModal size='4xl' open={open} onClose={isSubmitting ? undefined : onClose}>
      <div className='form-surface-header flex items-start justify-between gap-4 border-be border-divider p-5'>
        <div>
          <Typography variant='h5'>{lead ? dictionary.drawer.editTitle : dictionary.drawer.addTitle}</Typography>
        </div>
        <IconButton onClick={onClose} disabled={isSubmitting}>
          <i className='tabler-x' />
        </IconButton>
      </div>
      <form onSubmit={handleSubmit(submit)} className='form-surface-scroll flex flex-1 flex-col gap-5 py-5' noValidate>
        <FormSectionCards labels={[dictionary.drawer.leadContactSection, dictionary.drawer.metricsScheduleSection]}>
          <div className='grid grid-cols-12 gap-4 [&>*]:col-span-12 md:[&>*]:col-span-4'>
            {field('title', dictionary.fields.title)}
            {field('company_name', dictionary.fields.company)}
            {field('contact_name', dictionary.fields.contact)}
          </div>
          <div className='grid grid-cols-12 gap-4 [&>*]:col-span-12 md:[&>*]:col-span-4'>
            {field('email', dictionary.fields.email, { type: 'email' })}
            {field('phone', dictionary.fields.phone, {
              type: 'tel',
              slotProps: { htmlInput: { dir: 'ltr', inputMode: 'tel' } }
            })}
            <Controller
              name='country_id'
              control={control}
              render={({ field: controllerField }) => (
                <SearchableSelect
                  error={Boolean(errors.country_id)}
                  getOptionDisabled={item => Boolean(item.disabled)}
                  getOptionLabel={item => item.label}
                  helperText={errors.country_id?.message}
                  label={dictionary.fields.country || 'Operational Country'}
                  noOptionsText={dictionary.drawer.noActiveCountries}
                  options={countryOptions}
                  value={controllerField.value || ''}
                  onChange={controllerField.onChange}
                />
              )}
            />
          </div>
          <div className='grid grid-cols-12 gap-4 [&>*]:col-span-12 md:[&>*]:col-span-3'>
            <Controller
              name='estimated_value'
              control={control}
              render={({ field: controllerField }) => (
                <CustomTextField
                  {...controllerField}
                  type='number'
                  value={controllerField.value ?? 0}
                  label={dictionary.fields.value}
                  inputProps={{ min: 0, step: '0.01' }}
                  error={Boolean(errors.estimated_value)}
                  helperText={errors.estimated_value?.message}
                  onChange={event =>
                    controllerField.onChange(event.target.value === '' ? 0 : Number(event.target.value))
                  }
                />
              )}
            />
            <Controller
              name='currency'
              control={control}
              render={({ field: controllerField }) => (
                <CustomTextField
                  {...controllerField}
                  select
                  required
                  value={controllerField.value || baseCurrency}
                  label={dictionary.fields.currency}
                  error={Boolean(errors.currency)}
                  helperText={errors.currency?.message}
                >
                  <MenuItem value='AFN'>AFN</MenuItem>
                  <MenuItem value='USD'>USD</MenuItem>
                </CustomTextField>
              )}
            />
            <Controller
              name='exchange_rate'
              control={control}
              render={({ field: controllerField }) => (
                <CustomTextField
                  {...controllerField}
                  type='number'
                  required
                  disabled={currency === 'AFN'}
                  value={controllerField.value ?? ''}
                  label={dictionary.fields.exchangeRate}
                  inputProps={{ min: 0.0001, step: '0.0001' }}
                  error={Boolean(errors.exchange_rate)}
                  helperText={errors.exchange_rate?.message}
                  onChange={event =>
                    controllerField.onChange(event.target.value === '' ? 0 : Number(event.target.value))
                  }
                />
              )}
            />
            <Controller
              name='source_id'
              control={control}
              render={({ field: controllerField }) => (
                <SearchableSelect
                  error={Boolean(errors.source_id)}
                  getOptionLabel={item => item.label}
                  helperText={errors.source_id?.message}
                  label={dictionary.fields.source}
                  options={options.sources}
                  required
                  disabled={Boolean(lead)}
                  value={controllerField.value || ''}
                  onChange={controllerField.onChange}
                />
              )}
            />
          </div>
          <div
            className={`grid grid-cols-12 gap-4 [&>*]:col-span-12 ${agencyServicesEnabled ? 'md:[&>*]:col-span-4' : 'md:[&>*]:col-span-6'}`}
          >
            {agencyServicesEnabled && (
              <Controller
                name='service_type_id'
                control={control}
                render={({ field: controllerField }) => (
                  <SearchableSelect
                    required
                    disabled={Boolean(lead?.client_id)}
                    error={Boolean(errors.service_type_id)}
                    getOptionLabel={item => item.label}
                    helperText={errors.service_type_id?.message}
                    label={dictionary.fields.service}
                    options={options.serviceTypes || []}
                    value={controllerField.value || ''}
                    onChange={controllerField.onChange}
                  />
                )}
              />
            )}
            <Controller
              name='assigned_to_id'
              control={control}
              render={({ field: controllerField }) => (
                <SearchableSelect
                  error={Boolean(errors.assigned_to_id)}
                  getOptionLabel={item => item.full_name}
                  helperText={errors.assigned_to_id?.message}
                  label={dictionary.fields.assigned}
                  options={options.staff}
                  value={controllerField.value || ''}
                  onChange={controllerField.onChange}
                />
              )}
            />
            {field('next_follow_up_date', dictionary.fields.followUp, {
              mode: 'datetime',
              slotProps: { inputLabel: { shrink: true } }
            })}
          </div>
          {field('notes', dictionary.fields.notes, { multiline: true, minRows: 4 })}
        </FormSectionCards>
        <div className='form-surface-actions -mx-5 -mb-5 mt-auto flex justify-end gap-3 px-5 pt-5'>
          <Button variant='tonal' color='secondary' disabled={isSubmitting} onClick={onClose}>
            {dictionary.actions.cancel}
          </Button>
          <Button type='submit' variant='contained' disabled={isSubmitting}>
            <LoadingButtonContent loading={isSubmitting} loadingLabel={dictionary.actions.saving}>
              {lead ? dictionary.actions.save : dictionary.actions.create}
            </LoadingButtonContent>
          </Button>
        </div>
      </form>
    </FormModal>
  )
}

export default LeadDrawer
