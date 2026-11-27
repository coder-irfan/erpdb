'use client'

import { useEffect, useMemo } from 'react'

import { valibotResolver } from '@hookform/resolvers/valibot'
import Button from '@mui/material/Button'
import IconButton from '@mui/material/IconButton'
import Typography from '@mui/material/Typography'
import { Controller, useForm } from 'react-hook-form'
import { toast } from 'sonner'

import CustomTextField from '@core/components/mui/TextField'
import LoadingButtonContent from '@/components/LoadingButtonContent'
import FormModal from '@/components/dialogs/FormModal'
import FormSectionCards from '@/components/forms/FormSectionCards'
import useActiveCountries from '@/hooks/useActiveCountries'
import SearchableSelect from '@/components/ui/SearchableSelect'
import { hasAgencyServices } from '@/libs/appMode'
import { createClientSchema } from '@/schemas/crm/clients'

const agencyServicesEnabled = hasAgencyServices()
const REQUIRED_FIELDS = new Set(['company_name', 'primary_contact_name', 'email', 'phone'])

const EMPTY = {
  company_name: '',
  primary_contact_name: '',
  email: '',
  phone: '',
  address: '',
  country_id: '',
  tax_number: '',
  account_manager_id: '',
  service_type_id: '',
  notes: ''
}

const SectionTitle = ({ children }) => children

const ClientFormDrawer = ({
  open,
  client,
  staff,
  countries = [],
  serviceTypes = [],
  locale,
  dictionary,
  onClose,
  onSaved
}) => {
  const activeCountries = useActiveCountries(open, countries)

  const countryOptions = useMemo(
    () =>
      client?.country && !activeCountries.some(item => item.id === client.country.id)
        ? [...activeCountries, { ...client.country, disabled: true }]
        : activeCountries,
    [activeCountries, client]
  )

  const {
    control,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting }
  } = useForm({
    resolver: valibotResolver(
      createClientSchema(dictionary.validation, {
        includeStatus: false,
        requireService: agencyServicesEnabled && !client
      })
    ),
    defaultValues: EMPTY
  })

  useEffect(() => {
    reset(
      client
        ? {
            company_name: client.company_name || '',
            primary_contact_name: client.primary_contact_name || '',
            email: client.email || '',
            phone: client.phone || '',
            address: client.address || '',
            country_id: client.country_id || '',
            tax_number: client.tax_id || '',
            account_manager_id: client.account_manager_id || '',
            service_type_id: '',
            notes: client.notes || ''
          }
        : EMPTY
    )
  }, [client, open, reset])

  const submit = async values => {
    try {
      const endpoint = client ? `/api/crm/clients/${client.id}?locale=${locale}` : `/api/crm/clients?locale=${locale}`

      const response = await fetch(endpoint, {
        method: client ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(values)
      })

      const result = await response.json()

      if (!response.ok || !result.success) return toast.error(result.error || dictionary.messages.operationFailed)
      toast.success(result.message)
      onClose()
      await onSaved()
    } catch {
      toast.error(dictionary.messages.operationFailed)
    }
  }

  const field = (name, label, props = {}) => (
    <Controller
      name={name}
      control={control}
      render={({ field: controllerField }) => (
        <CustomTextField
          {...controllerField}
          {...props}
          required={REQUIRED_FIELDS.has(name)}
          value={controllerField.value ?? ''}
          label={label}
          error={Boolean(errors[name])}
          helperText={errors[name]?.message}
        />
      )}
    />
  )

  return (
    <FormModal size='4xl' open={open} onClose={isSubmitting ? undefined : onClose}>
      <div className='form-surface-header flex items-start justify-between gap-4 border-be border-divider p-5'>
        <div>
          <Typography variant='h5'>{client ? dictionary.form.editTitle : dictionary.form.addTitle}</Typography>
        </div>
        <IconButton onClick={onClose} disabled={isSubmitting}>
          <i className='tabler-x' />
        </IconButton>
      </div>
      <form onSubmit={handleSubmit(submit)} className='form-surface-scroll flex flex-1 flex-col gap-5 p-5' noValidate>
        <FormSectionCards labels={[dictionary.tabs.overview]}>
          <div className='grid grid-cols-12 gap-4 [&>*]:col-span-12 md:[&>*]:col-span-4'>
            {field('company_name', dictionary.fields.company)}
            {field('primary_contact_name', dictionary.fields.contact)}
            {field('email', dictionary.fields.email, { type: 'email' })}
          </div>
          <div
            className={`grid grid-cols-12 gap-4 [&>*]:col-span-12 ${agencyServicesEnabled && !client ? 'md:[&>*]:col-span-4' : 'md:[&>*]:col-span-6'}`}
          >
            {field('phone', dictionary.fields.phone)}
            {agencyServicesEnabled && !client && (
              <Controller
                name='service_type_id'
                control={control}
                render={({ field: controllerField }) => (
                  <SearchableSelect
                    required
                    error={Boolean(errors.service_type_id)}
                    getOptionLabel={item => item.label}
                    helperText={errors.service_type_id?.message}
                    label={dictionary.fields.service}
                    options={serviceTypes}
                    value={controllerField.value || ''}
                    onChange={controllerField.onChange}
                  />
                )}
              />
            )}
            {field('tax_number', dictionary.fields.tax)}
          </div>

          <div className='grid grid-cols-12 gap-4 [&>*]:col-span-12 md:[&>:not(:last-child)]:col-span-4'>
            {field('address', dictionary.fields.address)}
            <Controller
              name='account_manager_id'
              control={control}
              render={({ field: controllerField }) => (
                <SearchableSelect
                  error={Boolean(errors.account_manager_id)}
                  getOptionLabel={item => `${item.full_name} — ${item.position || ''}`.trim()}
                  helperText={errors.account_manager_id?.message}
                  label={dictionary.fields.manager}
                  options={staff}
                  value={controllerField.value || ''}
                  onChange={controllerField.onChange}
                />
              )}
            />
            <Controller
              name='country_id'
              control={control}
              render={({ field: controllerField }) => (
                <SearchableSelect
                  className='form-field-full'
                  error={Boolean(errors.country_id)}
                  getOptionDisabled={item => Boolean(item.disabled)}
                  getOptionLabel={item => item.label}
                  helperText={errors.country_id?.message}
                  label={dictionary.fields.country}
                  noOptionsText={dictionary.form.noActiveCountries}
                  options={countryOptions}
                  value={controllerField.value || ''}
                  onChange={controllerField.onChange}
                />
              )}
            />

            <div>{field('notes', dictionary.fields.notes, { multiline: true, minRows: 3, className: 'is-full' })}</div>
          </div>
        </FormSectionCards>
        <div className='form-surface-actions -mx-5 -mb-5 mt-auto flex justify-end gap-3 px-5 pt-5'>
          <Button variant='tonal' color='secondary' onClick={onClose} disabled={isSubmitting}>
            {dictionary.actions.cancel}
          </Button>
          <Button type='submit' variant='contained' disabled={isSubmitting}>
            <LoadingButtonContent loading={isSubmitting} loadingLabel={dictionary.actions.saving}>
              {client ? dictionary.actions.save : dictionary.actions.create}
            </LoadingButtonContent>
          </Button>
        </div>
      </form>
    </FormModal>
  )
}

export default ClientFormDrawer
