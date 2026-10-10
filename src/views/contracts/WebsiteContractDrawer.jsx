'use client'

import { useEffect, useMemo } from 'react'

import { Icon } from '@iconify/react'
import { valibotResolver } from '@hookform/resolvers/valibot'
import Button from '@mui/material/Button'
import Chip from '@mui/material/Chip'
import IconButton from '@mui/material/IconButton'
import MenuItem from '@mui/material/MenuItem'
import Typography from '@mui/material/Typography'
import { Controller, useForm, useWatch } from 'react-hook-form'
import { toast } from 'sonner'

import CustomTextField from '@core/components/mui/TextField'
import { createContract, updateContract } from '@/actions/contracts'
import FormModal from '@/components/dialogs/FormModal'
import FormSectionCards from '@/components/forms/FormSectionCards'
import CustomDatePicker from '@/components/inputs/CustomDatePicker'
import LoadingButtonContent from '@/components/LoadingButtonContent'
import SearchableSelect from '@/components/ui/SearchableSelect'
import { createContractSchema } from '@/schemas/contracts'
import { calculateContractEndDate, toDateInputValue } from '@/utils/contractDuration'
import {
  parseWebsiteContractMetadata,
  serializeWebsiteContractMetadata,
  TECHNOLOGY_ICONS,
  WEBSITE_TECHNOLOGIES
} from '@/utils/websiteContractMetadata'

const defaultOption = options => options.find(item => item.is_default)?.id || options[0]?.id || ''

const emptyValues = options => ({
  client_id: '',
  title: '',
  contract_type_id: defaultOption(options.options.CONTRACT_TYPE_CUSTOMER || options.options.CONTRACT_TYPES || []),
  template_id: defaultOption(options.templates || []),
  legal_clause_ids: [],
  contract_duration: '',
  start_date: toDateInputValue(new Date()),
  end_date: '',
  total_amount: '',
  currency: options.baseCurrency || 'AFN',
  exchange_rate: String(options.exchangeRate || '65'),
  status_id: defaultOption(options.options.CONTRACT_STATUS || []),
  technologies: [],
  page_count: '',
  languages: [],
  host: '',
  domain: '',
  extend_fee: '',
  note: '',
  end_date_mode: 'AUTO'
})

const compactMultiSelectSx = {
  '& .MuiAutocomplete-inputRoot': {
    flexWrap: 'nowrap',
    overflowX: 'auto',
    overflowY: 'hidden',
    scrollbarWidth: 'none'
  },
  '& .MuiAutocomplete-inputRoot::-webkit-scrollbar': { display: 'none' },
  '& .MuiAutocomplete-tag': { flexShrink: 0 },
  '& .MuiAutocomplete-endAdornment': { flexShrink: 0 }
}

const WebsiteContractDrawer = ({
  open,
  contract,
  formOptions,
  locale,
  dictionary,
  websiteDictionary: w = {},
  serviceTypeValue = 'WEBSITE_DEVELOPMENT',
  parseMetadata = parseWebsiteContractMetadata,
  serializeMetadata = serializeWebsiteContractMetadata,
  onClose,
  onSaved
}) => {
  const resolver = useMemo(() => valibotResolver(createContractSchema(dictionary.validation)), [dictionary.validation])

  const {
    control,
    handleSubmit,
    reset,
    setValue,
    formState: { errors, isSubmitting }
  } = useForm({
    resolver: async (values, context, options) => {
      const result = await resolver({ ...values, target_category: 'CUSTOMER', service_metadata: {} }, context, options)

      return Object.keys(result.errors).length ? result : { ...result, values: { ...values, ...result.values } }
    },
    defaultValues: emptyValues(formOptions)
  })

  const startDate = useWatch({ control, name: 'start_date' })
  const durationId = useWatch({ control, name: 'contract_duration' })
  const endDateMode = useWatch({ control, name: 'end_date_mode' })
  const clientId = useWatch({ control, name: 'client_id' })
  const selectedClient = formOptions.clients.find(client => client.id === clientId)
  const durations = useMemo(() => formOptions.options.CONTRACT_DURATION || [], [formOptions.options.CONTRACT_DURATION])

  const languageOptions = useMemo(
    () => formOptions.options.CONTRACT_LANGUAGE || [],
    [formOptions.options.CONTRACT_LANGUAGE]
  )

  const serviceType = formOptions.serviceTypes?.find(option => option.value === serviceTypeValue)

  useEffect(() => {
    if (!open) return
    const metadata = parseMetadata(contract?.service_metadata)

    reset(
      contract
        ? {
            ...emptyValues(formOptions),
            client_id: contract.client_id || '',
            title: contract.title || '',
            contract_type_id: contract.contract_type_id || '',
            template_id: contract.template_id || '',
            legal_clause_ids: contract.legal_clause_ids || [],
            contract_duration: contract.contract_duration || '',
            start_date: toDateInputValue(contract.start_date),
            end_date: toDateInputValue(contract.end_date),
            total_amount: String(contract.total_amount || ''),
            currency: contract.currency || 'AFN',
            exchange_rate: String(contract.exchange_rate || formOptions.exchangeRate || '65'),
            status_id: contract.status_id || '',
            technologies: metadata.technologies,
            page_count: metadata.pageCount ?? '',
            languages: metadata.languages,
            host: metadata.host,
            domain: metadata.domain,
            extend_fee: metadata.extendFee,
            note: metadata.note,
            end_date_mode: metadata.endDateMode
          }
        : emptyValues(formOptions)
    )
  }, [contract, formOptions, open, parseMetadata, reset])

  useEffect(() => {
    if (endDateMode !== 'AUTO' || !startDate || !durationId) return
    const duration = durations.find(option => option.id === durationId)
    const calculated = calculateContractEndDate(startDate, duration)

    if (calculated) setValue('end_date', toDateInputValue(calculated), { shouldValidate: true })
  }, [durationId, durations, endDateMode, setValue, startDate])

  const submit = async values => {
    if (!serviceType) return toast.error(w.serviceTypeMissing || 'Website Development service type is not configured.')

    let metadata

    try {
      metadata = serializeMetadata({
        technologies: values.technologies,
        pageCount: values.page_count,
        languages: values.languages,
        host: values.host,
        domain: values.domain,
        extendFee: values.extend_fee,
        note: values.note,
        endDateMode: values.end_date_mode
      })
    } catch (error) {
      return toast.error(error.message)
    }

    const payload = { ...values, service_type_id: serviceType.id, service_metadata: metadata, locale }

    ;['technologies', 'page_count', 'languages', 'host', 'domain', 'extend_fee', 'note', 'end_date_mode'].forEach(
      key => delete payload[key]
    )

    const result = contract
      ? await updateContract(contract.id, payload, 'CUSTOMER')
      : await createContract(payload, 'CUSTOMER')

    if (!result.success) return toast.error(result.error || dictionary.messages.operationFailed)
    toast.success(result.message)
    onClose()
    await onSaved(result.data)
  }

  const text = (name, label, props = {}) => (
    <Controller
      name={name}
      control={control}
      render={({ field }) => (
        <CustomTextField
          {...field}
          {...props}
          value={field.value ?? ''}
          label={label}
          error={Boolean(errors[name])}
          helperText={errors[name]?.message}
        />
      )}
    />
  )

  const select = (name, label, options, props = {}) => (
    <Controller
      name={name}
      control={control}
      render={({ field }) => (
        <SearchableSelect
          {...props}
          label={label}
          options={options}
          value={field.value || ''}
          onChange={field.onChange}
          getOptionLabel={item => item.label}
          error={Boolean(errors[name])}
          helperText={errors[name]?.message}
        />
      )}
    />
  )

  return (
    <FormModal size='4xl' open={open} onClose={isSubmitting ? undefined : onClose}>
      <div className='flex items-start justify-between border-be border-divider p-5'>
        <div>
          <Typography variant='h5'>
            {contract ? w.editTitle || 'Edit Website Contract' : w.newTitle || 'New Website Contract'}
          </Typography>
          <Typography color='text.secondary'>
            {w.description || 'Website delivery scope, commercial terms, and agreement details.'}
          </Typography>
        </div>
        <IconButton onClick={onClose} disabled={isSubmitting}>
          <i className='tabler-x' />
        </IconButton>
      </div>
      <form className='form-surface-scroll flex flex-1 flex-col gap-5 p-5' onSubmit={handleSubmit(submit)} noValidate>
        <FormSectionCards
          labels={[
            w.clientAgreement || 'Client & agreement',
            w.websiteScope || 'Website scope',
            w.termFinancials || 'Term & financials',
            w.notes || 'Notes'
          ]}
        >
          <div className='grid grid-cols-12 gap-4 [&>*]:col-span-12 md:[&>*]:col-span-4'>
            <Controller
              name='client_id'
              control={control}
              render={({ field }) => (
                <SearchableSelect
                  required
                  label={w.selectClient || 'Select Client'}
                  options={formOptions.clients}
                  value={field.value || ''}
                  onChange={field.onChange}
                  getOptionLabel={item => item.company_name}
                  error={Boolean(errors.client_id)}
                  helperText={errors.client_id?.message}
                />
              )}
            />
            {text('title', w.contractTitle || 'Contract Title', { required: true, className: 'md:!col-span-6' })}
            {selectedClient && (
              <div className='form-field-full md:!col-span-6 rounded border border-primary/20 bg-primaryLighter p-3'>
                <Typography className='font-semibold'>{selectedClient.company_name}</Typography>
                <Typography variant='body2'>
                  {[selectedClient.primary_contact_name, selectedClient.email, selectedClient.phone]
                    .filter(Boolean)
                    .join(' · ')}
                </Typography>
                {selectedClient.address && (
                  <Typography variant='caption' color='text.secondary'>
                    {selectedClient.address}
                  </Typography>
                )}
              </div>
            )}
            {select(
              'contract_type_id',
              w.agreementType || 'Agreement Type',
              formOptions.options.CONTRACT_TYPE_CUSTOMER || formOptions.options.CONTRACT_TYPES || [],
              { className: 'md:!col-span-6' }
            )}
            {select('template_id', w.template || 'Agreement Template', formOptions.templates || [], {
              className: 'md:!col-span-6'
            })}
            <Controller
              name='legal_clause_ids'
              control={control}
              render={({ field }) => (
                <SearchableSelect
                  multiple
                  className='md:!col-span-6'
                  label={w.clauses || 'Legal Clauses'}
                  options={formOptions.clauses || []}
                  value={field.value || []}
                  onChange={field.onChange}
                  getOptionLabel={item => item.label}
                />
              )}
            />
          </div>
          <div className='grid grid-cols-12 gap-4 [&>*]:col-span-12 md:[&>*]:col-span-4'>
            <Controller
              name='technologies'
              control={control}
              render={({ field }) => (
                <SearchableSelect
                  multiple
                  forcePopupIcon
                  label={w.technologies || 'Technologies'}
                  options={WEBSITE_TECHNOLOGIES}
                  value={field.value || []}
                  onChange={field.onChange}
                  getOptionLabel={item => item}
                  getOptionValue={item => item}
                  sx={compactMultiSelectSx}
                  renderOption={(props, item) => (
                    <li {...props} key={item}>
                      <Icon icon={TECHNOLOGY_ICONS[item] || 'tabler:code'} className='me-2 text-lg' />
                      {item}
                    </li>
                  )}
                  renderTags={(items, getTagProps) =>
                    items.map((item, index) => (
                      <Chip
                        {...getTagProps({ index })}
                        key={item}
                        icon={TECHNOLOGY_ICONS[item] ? <Icon icon={TECHNOLOGY_ICONS[item]} /> : undefined}
                        label={item}
                        size='small'
                      />
                    ))
                  }
                />
              )}
            />
            {text('page_count', w.pages || 'Number of Pages', { type: 'number', inputProps: { min: 1, step: 1 } })}
            <Controller
              name='languages'
              control={control}
              render={({ field }) => (
                <SearchableSelect
                  multiple
                  forcePopupIcon
                  label={w.languages || 'Languages'}
                  options={languageOptions}
                  value={field.value || []}
                  onChange={field.onChange}
                  getOptionLabel={item => item.label}
                  getOptionValue={item => item.label}
                  noOptionsText={w.noLanguages || 'No active languages have been configured.'}
                  sx={compactMultiSelectSx}
                />
              )}
            />
            {text('host', w.host || 'Host / Provider', { className: 'md:!col-span-6' })}
            {text('domain', w.domain || 'Domain', { className: 'md:!col-span-6' })}
          </div>
          <div className='grid grid-cols-12 gap-4 [&>*]:col-span-12 md:[&>*]:col-span-4'>
            <Controller
              name='start_date'
              control={control}
              render={({ field }) => (
                <CustomDatePicker
                  required
                  locale={locale}
                  label={w.startDate || 'Start Date'}
                  {...field}
                  error={Boolean(errors.start_date)}
                  helperText={errors.start_date?.message}
                />
              )}
            />
            <Controller
              name='contract_duration'
              control={control}
              render={({ field }) => (
                <CustomTextField
                  select
                  required
                  label={w.renewalTerm || 'Renewal Term'}
                  {...field}
                  onChange={event => {
                    field.onChange(event)
                    setValue('end_date_mode', 'AUTO')
                  }}
                >
                  <MenuItem value=''>{w.selectTerm || 'Select term'}</MenuItem>
                  {durations.map(item => (
                    <MenuItem key={item.id} value={item.id}>
                      {item.label}
                    </MenuItem>
                  ))}
                </CustomTextField>
              )}
            />
            <Controller
              name='end_date'
              control={control}
              render={({ field }) => (
                <CustomDatePicker
                  required
                  locale={locale}
                  label={w.endDate || 'End Date'}
                  {...field}
                  minDate={startDate}
                  onChange={value => {
                    field.onChange(value)
                    setValue('end_date_mode', 'MANUAL')
                  }}
                  error={Boolean(errors.end_date)}
                  helperText={
                    endDateMode === 'MANUAL'
                      ? w.manualOverride || 'Manual override'
                      : errors.end_date?.message || w.calculatedEndDate || 'Calculated from the renewal term'
                  }
                />
              )}
            />
            {text('total_amount', w.amount || 'Amount', {
              required: true,
              type: 'number',
              inputProps: { min: 0, step: '0.01' }
            })}
            <Controller
              name='currency'
              control={control}
              render={({ field }) => (
                <CustomTextField select required label={w.currency || 'Currency'} {...field}>
                  {['AFN', 'USD'].map(item => (
                    <MenuItem key={item} value={item}>
                      {item}
                    </MenuItem>
                  ))}
                </CustomTextField>
              )}
            />
            {text('exchange_rate', w.exchangeRate || 'Exchange Rate', {
              required: true,
              type: 'number',
              inputProps: { min: 0, step: '0.0001' }
            })}
            {text('extend_fee', w.extendFee || 'Extend Fee', {
              type: 'number',
              inputProps: { min: 0, step: '0.01' },
              className: 'md:!col-span-6'
            })}
            {select('status_id', w.status || 'Status', formOptions.options.CONTRACT_STATUS || [], {
              className: 'md:!col-span-6'
            })}
          </div>
          <div className='grid grid-cols-12 gap-4 [&>*]:col-span-12'>
            {text('note', w.note || 'Note', { multiline: true, minRows: 3 })}
          </div>
        </FormSectionCards>
        <div className='form-surface-actions -mx-5 -mb-5 mt-auto flex justify-end gap-3 px-5 pt-5'>
          <Button variant='tonal' color='secondary' onClick={onClose} disabled={isSubmitting}>
            {w.cancel || 'Cancel'}
          </Button>
          <Button type='submit' variant='contained' disabled={isSubmitting || !serviceType}>
            <LoadingButtonContent loading={isSubmitting} loadingLabel={w.saving || 'Saving…'}>
              {w.save || 'Save Contract'}
            </LoadingButtonContent>
          </Button>
        </div>
      </form>
    </FormModal>
  )
}

export default WebsiteContractDrawer
