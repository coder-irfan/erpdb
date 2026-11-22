'use client'

import { useEffect, useMemo } from 'react'

import { valibotResolver } from '@hookform/resolvers/valibot'
import Button from '@mui/material/Button'
import Alert from '@mui/material/Alert'
import FormControlLabel from '@mui/material/FormControlLabel'
import IconButton from '@mui/material/IconButton'
import MenuItem from '@mui/material/MenuItem'
import Switch from '@mui/material/Switch'
import Tooltip from '@mui/material/Tooltip'
import Typography from '@mui/material/Typography'
import { Controller, useForm, useWatch } from 'react-hook-form'
import { toast } from 'sonner'

import CustomTextField from '@core/components/mui/TextField'
import { createContract, updateContract } from '@/actions/contracts'
import { createStaffContract, updateStaffContract } from '@/actions/hrm/contracts'
import DateDurationHelper from '@/components/contracts/DateDurationHelper'
import LoadingButtonContent from '@/components/LoadingButtonContent'
import FormModal from '@/components/dialogs/FormModal'
import FormSectionCards, { FormSectionTitle } from '@/components/forms/FormSectionCards'
import useActiveCountries from '@/hooks/useActiveCountries'
import NativeDateTimeInput from '@/components/inputs/NativeDateTimeInput'
import SearchableSelect from '@/components/ui/SearchableSelect'
import { CONTRACT_TYPE_DOMAINS } from '@/data/contractTypes'
import { createContractSchema } from '@/schemas/contracts'
import { createStaffContractSchema } from '@/schemas/hrm/contracts'
import { toDateInputValue } from '@/utils/contractDuration'

const REQUIRED_FIELDS = new Set([
  'title',
  'total_amount',
  'currency',
  'exchange_rate',
  'start_date',
  'end_date',
  'base_salary'
])

const SEARCHABLE_SELECT_FIELDS = new Set([
  'account_manager_id',
  'contract_type_id',
  'country_id',
  'lead_id',
  'staff_id',
  'template_id'
])

const getDefaultStatus = statuses =>
  statuses.find(option => option.is_default)?.id ||
  statuses.find(option => option.value === 'DRAFT')?.id ||
  statuses[0]?.id ||
  ''

const getDefaultOption = options => options.find(option => option.is_default)?.id || options[0]?.id || ''

const getEmptyValues = (formOptions, contractContext = 'CUSTOMER') => ({
  client_id: '',
  vendor_id: '',
  vendor_name: '',
  vendor_contact_name: '',
  vendor_contact_email: '',
  vendor_phone: '',
  vendor_address: '',
  lead_id: '',
  staff_id: '',
  title: '',
  contract_type_id: '',
  template_id: getDefaultOption(formOptions.templates || []),
  contract_duration: '',
  legal_clause_ids: [],
  previous_contract_id: '',
  termination_reason: '',
  probation_days: 90,
  notice_period_days: 30,
  annual_leave_days: 25,
  compensation_type: 'FIXED',
  base_salary: '',
  salary_currency: formOptions.baseCurrency || 'AFN',
  salary_exchange_rate: formOptions.baseCurrency === 'AFN' ? '1' : String(formOptions.exchangeRate || '65'),
  project_pay_type: 'NONE',
  project_pay_value: '0',
  project_pay_trigger: 'PROJECT_APPROVED',
  total_amount: '',
  currency: formOptions.baseCurrency || 'AFN',
  exchange_rate: String(formOptions.exchangeRate || '65'),
  start_date: toDateInputValue(new Date()),
  end_date: '',
  status_id:
    contractContext === 'HRM'
      ? getDefaultStatus(formOptions.options.CONTRACT_STATUS || [])
      : formOptions.options.CONTRACT_STATUS?.find(option => option.value === 'DRAFT')?.id ||
        getDefaultStatus(formOptions.options.CONTRACT_STATUS || []),
  country_id: '',
  level_id: '',
  account_manager_id: '',
  auto_renew: false,
  invoice_id: '',
  installment_schedule: '',
  termination_date: ''
})

const ContractFormDrawer = ({
  open,
  contract,
  formOptions,
  locale,
  dictionary,
  contractContext = 'CUSTOMER',
  initialValues = null,
  drawerTitle = null,
  onClose,
  onSaved
}) => {
  const resolver = useMemo(
    () => async (values, context, options) => {
      const schema =
        contractContext === 'HRM'
          ? createStaffContractSchema(dictionary.validation)
          : createContractSchema(dictionary.validation)

      return valibotResolver(schema)({ ...values, target_category: contractContext }, context, options)
    },
    [contractContext, dictionary.validation]
  )

  const {
    control,
    handleSubmit,
    reset,
    setValue,
    formState: { errors, isSubmitting }
  } = useForm({ resolver, defaultValues: getEmptyValues(formOptions, contractContext) })

  const targetCategory = contractContext
  const startDate = useWatch({ control, name: 'start_date' })
  const endDate = useWatch({ control, name: 'end_date' })
  const durationId = useWatch({ control, name: 'contract_duration' })
  const staffId = useWatch({ control, name: 'staff_id' })
  const compensationType = useWatch({ control, name: 'compensation_type' })
  const projectPayType = useWatch({ control, name: 'project_pay_type' })
  const salaryCurrency = useWatch({ control, name: 'salary_currency' })

  const compensationFieldSpan =
    compensationType === 'PROJECT_ONLY' ? 'col-span-12 md:col-span-4' : 'col-span-12 md:col-span-3'

  const configuredDurations = formOptions.options.CONTRACT_DURATION
  const countries = useActiveCountries(open, formOptions.options.COUNTRY || [])

  const countryOptions = useMemo(
    () =>
      contract?.country && !countries.some(option => option.id === contract.country.id)
        ? [...countries, { ...contract.country, disabled: true }]
        : countries,
    [contract, countries]
  )

  const durations = useMemo(() => configuredDurations || [], [configuredDurations])

  const isTerminatedHrmContract = targetCategory === 'HRM' && contract?.status?.value === 'TERMINATED'

  const isLockedHrmContract = targetCategory === 'HRM' && Boolean(contract) && contract.status?.value !== 'DRAFT'

  const isHrmRenewalDraft =
    targetCategory === 'HRM' && contract?.status?.value === 'DRAFT' && Boolean(contract.previous_contract_id)

  const isHrmStaffLocked = isLockedHrmContract || isHrmRenewalDraft

  const selectedStaff = useMemo(
    () =>
      (formOptions.staff || []).find(person => person.id === staffId) ||
      (contract?.staff_id === staffId ? contract.staff : null),
    [contract?.staff, contract?.staff_id, formOptions.staff, staffId]
  )

  const typeCategory = CONTRACT_TYPE_DOMAINS[targetCategory] || CONTRACT_TYPE_DOMAINS.CUSTOMER

  const configuredTypeOptions = (formOptions.options.CONTRACT_TYPES || []).filter(
    option =>
      option.category === typeCategory ||
      (['CUSTOMER', 'OTHERS'].includes(targetCategory) && option.category === 'CONTRACT_TYPE')
  )

  const typeOptions =
    contract?.contract_type && !configuredTypeOptions.some(option => option.id === contract.contract_type.id)
      ? [...configuredTypeOptions, contract.contract_type]
      : configuredTypeOptions

  useEffect(() => {
    if (!open) return

    const resetValues = contract
      ? {
          ...getEmptyValues(formOptions, targetCategory),
          client_id: contract.client_id || '',
          vendor_id: contract.vendor_id || '',
          vendor_name:
            contract.vendor?.company_name ||
            (contract.contract_type?.category === 'CONTRACT_TYPE_OTHER' ? contract.title : ''),
          vendor_contact_name: contract.vendor?.contact_name || '',
          vendor_contact_email: contract.vendor?.email || '',
          vendor_phone: contract.vendor?.phone || '',
          vendor_address: contract.vendor?.address || '',
          lead_id: contract.lead_id || '',
          previous_contract_id: contract.previous_contract_id || '',
          staff_id: contract.staff_id || '',
          title: contract.title || '',
          contract_type_id: contract.contract_type_id || '',
          template_id:
            contract.template_id ||
            (contract.contract_type?.category === 'CONTRACT_POLICY' ? contract.contract_type_id : ''),
          contract_duration: contract.contract_duration || '',
          legal_clause_ids: Array.isArray(contract.legal_clause_ids) ? contract.legal_clause_ids : [],
          total_amount: String(contract.total_amount || ''),
          currency: contract.currency || formOptions.baseCurrency || 'AFN',
          exchange_rate: String(contract.exchange_rate || formOptions.exchangeRate || '65'),
          start_date: toDateInputValue(contract.start_date),
          end_date: toDateInputValue(contract.end_date),
          status_id: contract.status_id || getDefaultStatus(formOptions.options.CONTRACT_STATUS || []),
          country_id: contract.country_id || '',
          level_id: contract.level_id || '',
          account_manager_id: contract.account_manager_id || '',
          auto_renew: Boolean(contract.auto_renew),
          probation_days: contract.probation_days || 90,
          notice_period_days: contract.notice_period_days || 30,
          annual_leave_days: contract.annual_leave_days ?? 25,
          compensation_type: contract.compensation_type || 'FIXED',
          base_salary: contract.base_salary || '',
          salary_currency: contract.salary_currency || formOptions.baseCurrency || 'AFN',
          salary_exchange_rate: String(contract.salary_exchange_rate || formOptions.exchangeRate || '65'),
          project_pay_type: contract.project_pay_type || 'NONE',
          project_pay_value: contract.project_pay_value || '0',
          project_pay_trigger: contract.project_pay_trigger || 'PROJECT_APPROVED',
          termination_date: toDateInputValue(contract.termination_date),
          termination_reason: contract.termination_reason || ''
        }
      : initialValues
        ? {
            ...getEmptyValues(formOptions, targetCategory),
            ...initialValues,
            staff_id: initialValues.staff_id || '',
            contract_type_id: initialValues.contract_type_id || '',
            template_id: initialValues.template_id || getDefaultOption(formOptions.templates || []),
            contract_duration: initialValues.contract_duration || initialValues.duration_id || '',
            legal_clause_ids: Array.isArray(initialValues.legal_clause_ids) ? initialValues.legal_clause_ids : [],
            currency: initialValues.currency || formOptions.baseCurrency || 'AFN',
            exchange_rate: String(initialValues.exchange_rate || formOptions.exchangeRate || '65'),
            start_date: toDateInputValue(initialValues.start_date || new Date()),
            end_date: toDateInputValue(initialValues.end_date),
            status_id: initialValues.status_id || getDefaultStatus(formOptions.options.CONTRACT_STATUS || [])
          }
        : getEmptyValues(formOptions, targetCategory)

    reset(resetValues)
  }, [contract, formOptions, initialValues, open, reset, targetCategory])

  const submit = async values => {
    try {
      const payload = {
        ...values,
        locale
      }

      delete payload.target_category

      const result =
        targetCategory === 'HRM'
          ? contract
            ? await updateStaffContract(contract.id, payload)
            : await createStaffContract(payload)
          : contract
            ? await updateContract(contract.id, payload, targetCategory)
            : await createContract(payload, targetCategory)

      if (!result?.success) return toast.error(result?.error || dictionary.messages.operationFailed)

      toast.success(result.message)
      onClose()
      await onSaved(result.data)
    } catch {
      toast.error(dictionary.messages.operationFailed)
    }
  }

  const showInvalidFormMessage = () =>
    toast.error(dictionary.validation.required || dictionary.messages.operationFailed)

  const field = (name, label, props = {}) => {
    const FieldComponent = props.type === 'date' ? NativeDateTimeInput : CustomTextField
    const resolvedProps = props.type === 'date' ? { ...props, type: undefined, locale } : props

    const requiredForOther =
      targetCategory === 'OTHERS' && ['vendor_name', 'vendor_contact_name', 'vendor_contact_email'].includes(name)

    return (
      <Controller
        name={name}
        control={control}
        render={({ field: controllerField }) => (
          <FieldComponent
            {...controllerField}
            {...resolvedProps}
            {...(props.type === 'date'
              ? { onChange: event => controllerField.onChange(event?.target?.value || '') }
              : {})}
            required={REQUIRED_FIELDS.has(name) || requiredForOther}
            value={controllerField.value ?? ''}
            label={label}
            error={Boolean(errors[name])}
            helperText={errors[name]?.message || resolvedProps.helperText}
          />
        )}
      />
    )
  }

  const selectField = (name, label, options, { disabled = false, className, onChange } = {}) => (
    <Controller
      name={name}
      control={control}
      render={({ field }) =>
        SEARCHABLE_SELECT_FIELDS.has(name) ? (
          <SearchableSelect
            className={className}
            disabled={isSubmitting || disabled}
            error={Boolean(errors[name])}
            getOptionDisabled={option => Boolean(option.disabled)}
            getOptionLabel={option => option.label}
            helperText={errors[name]?.message}
            label={label}
            noOptionsText={dictionary.form.noActiveOptions}
            options={options}
            required={
              [
                'contract_type_id',
                'template_id',
                'compensation_type',
                'project_pay_type',
                'project_pay_trigger'
              ].includes(name) ||
              (targetCategory === 'OTHERS' && ['country_id', 'account_manager_id'].includes(name))
            }
            value={field.value || ''}
            onChange={value => {
              field.onChange(value)
              onChange?.(value)
            }}
          />
        ) : (
          <CustomTextField
            {...field}
            className={className}
            select
            disabled={isSubmitting || disabled}
            value={field.value || ''}
            label={label}
            required={
              [
                'contract_type_id',
                'template_id',
                'compensation_type',
                'project_pay_type',
                'project_pay_trigger'
              ].includes(name) ||
              (targetCategory === 'OTHERS' && ['country_id', 'account_manager_id'].includes(name))
            }
            error={Boolean(errors[name])}
            helperText={errors[name]?.message}
            onChange={event => {
              field.onChange(event)
              onChange?.(event.target.value)
            }}
            slotProps={{
              select: {
                displayEmpty: true,
                renderValue: selected => options.find(option => option.id === selected)?.label || ''
              }
            }}
          >
            {!options.length && (
              <MenuItem disabled value=''>
                {dictionary.form.noActiveOptions}
              </MenuItem>
            )}
            {options.map(option => (
              <MenuItem disabled={option.disabled} key={option.id} value={option.id}>
                {option.label}
              </MenuItem>
            ))}
          </CustomTextField>
        )
      }
    />
  )

  const clientField = (
    <Controller
      name='client_id'
      control={control}
      render={({ field }) => (
        <SearchableSelect
          error={Boolean(errors.client_id)}
          getOptionLabel={option => option.company_name}
          helperText={errors.client_id?.message}
          label={dictionary.fields.customerClient}
          options={formOptions.clients}
          value={field.value || ''}
          onChange={field.onChange}
        />
      )}
    />
  )

  const legalClausesField = (
    <Controller
      name='legal_clause_ids'
      control={control}
      render={({ field }) => (
        <SearchableSelect
          multiple
          disabled={isSubmitting || isLockedHrmContract}
          error={Boolean(errors.legal_clause_ids)}
          getOptionLabel={clause => clause.label}
          label={dictionary.fields.legalClauses}
          options={formOptions.clauses || []}
          value={field.value || []}
          onChange={field.onChange}
        />
      )}
    />
  )

  return (
    <FormModal size='4xl' open={open} onClose={isSubmitting ? undefined : onClose}>
      <div className='form-surface-header flex items-start justify-between gap-4 border-be border-divider p-5'>
        <div>
          <Typography variant='h5'>
            {drawerTitle || (contract ? dictionary.form.editTitle : dictionary.form.addTitle)}
          </Typography>
          <Typography color='text.secondary'>
            {dictionary.form.moduleDescription || dictionary.form.description}
          </Typography>
        </div>
        <IconButton onClick={onClose} disabled={isSubmitting}>
          <i className='tabler-x' />
        </IconButton>
      </div>
      <form
        onSubmit={handleSubmit(submit, showInvalidFormMessage)}
        className='form-surface-scroll flex flex-1 flex-col gap-5 p-5'
        noValidate
      >
        <FormSectionCards
          labels={
            targetCategory === 'OTHERS'
              ? [
                  dictionary.form.generalSection,
                  dictionary.form.agreementSection,
                  dictionary.form.termsSection,
                  dictionary.form.financialSection
                ]
              : targetCategory === 'HRM'
                ? [dictionary.form.generalSection, dictionary.form.termsSection]
                : [dictionary.form.generalSection, dictionary.form.termsSection, dictionary.form.financialSection]
          }
        >
          {contract && targetCategory !== 'HRM' && (
            <div className='col-span-12 w-full grid grid-cols-12 gap-4 [&>*]:col-span-12 md:[&>*]:col-span-4'>
              <CustomTextField
                label={dictionary.fields.status}
                value={contract.status?.label || contract.status?.value || ''}
                slotProps={{ input: { readOnly: true } }}
              />
            </div>
          )}
          {targetCategory === 'HRM' && [
            <div key='hrm-contract-information-fields' className='contents'>
              <FormSectionTitle>{dictionary.form.generalSection}</FormSectionTitle>
              <div className='col-span-12 w-full grid grid-cols-12 gap-4'>
                {selectField(
                  'staff_id',
                  dictionary.fields.staffMember,
                  (formOptions.staff || []).map(person => ({ ...person, label: person.full_name })),
                  {
                    className: contract ? 'col-span-12 md:col-span-4' : 'col-span-12 md:col-span-6',
                    disabled: isHrmStaffLocked
                  }
                )}
                {selectField('contract_type_id', dictionary.fields.contractType, typeOptions, {
                  className: contract ? 'col-span-12 md:col-span-4' : 'col-span-12 md:col-span-6',
                  disabled: isLockedHrmContract
                })}
                {contract && (
                  <CustomTextField
                    className='col-span-12 md:col-span-4'
                    label={dictionary.fields.status}
                    value={contract.status?.label || contract.status?.value || ''}
                    slotProps={{ input: { readOnly: true } }}
                  />
                )}
              </div>
              {isLockedHrmContract && (
                <Alert severity='info' className='col-span-12'>
                  {dictionary.messages.contractEditLocked}
                </Alert>
              )}
              {isHrmRenewalDraft && (
                <Alert severity='info' className='col-span-12'>
                  {dictionary.messages.renewalStaffLocked}
                </Alert>
              )}
              {selectedStaff && (
                <div className='col-span-12 w-full rounded border border-primary/20 bg-primaryLighter p-4'>
                  <div>
                    <Typography variant='caption' color='text.secondary'>
                      {dictionary.fields.position || dictionary.fields.positionTitle}
                    </Typography>
                    <Typography className='font-medium'>{selectedStaff.position || '—'}</Typography>
                  </div>
                </div>
              )}
              <div className='col-span-12 w-full grid grid-cols-12 gap-4 [&>*]:col-span-12 md:[&>*]:col-span-4'>
                {field('start_date', dictionary.fields.startDate, {
                  type: 'date',
                  disabled: isLockedHrmContract || isSubmitting,
                  slotProps: { inputLabel: { shrink: true } }
                })}
                <DateDurationHelper
                  labels={dictionary.durationHelper}
                  startDate={startDate}
                  endDate={endDate}
                  durationId={durationId}
                  durationOptions={durations}
                  locale={locale}
                  disabled={isLockedHrmContract || isSubmitting}
                  onDurationChange={value => setValue('contract_duration', value, { shouldDirty: true })}
                  onEndDateChange={value => setValue('end_date', value, { shouldDirty: true, shouldValidate: true })}
                />
                {field('end_date', dictionary.fields.endDate, {
                  type: 'date',
                  disabled: isLockedHrmContract || isSubmitting,
                  slotProps: { inputLabel: { shrink: true } }
                })}
              </div>
            </div>,
            <div key='hrm-compensation-fields' className='contents'>
              <FormSectionTitle>{dictionary.form.compensationSection}</FormSectionTitle>
              <div className='col-span-12 w-full grid grid-cols-12 gap-4'>
                {selectField(
                  'compensation_type',
                  dictionary.fields.compensationType,
                  ['FIXED', 'PROJECT_ONLY', 'FIXED_PLUS_PROJECT'].map(value => ({
                    id: value,
                    label: dictionary.compensation.types[value]
                  })),
                  {
                    className: compensationFieldSpan,
                    disabled: isLockedHrmContract,
                    onChange: nextType => {
                      if (nextType === 'FIXED') {
                        setValue('project_pay_type', 'NONE', { shouldDirty: true })
                        setValue('project_pay_value', '0', { shouldDirty: true })
                      } else if (projectPayType === 'NONE') {
                        setValue('project_pay_type', 'FIXED', { shouldDirty: true, shouldValidate: true })
                      }

                      if (nextType === 'PROJECT_ONLY') setValue('base_salary', '0', { shouldDirty: true })
                    }
                  }
                )}
                {compensationType !== 'PROJECT_ONLY' && (
                  <div className={compensationFieldSpan}>
                    {field('base_salary', dictionary.fields.baseSalary, {
                      type: 'number',
                      disabled: isLockedHrmContract || isSubmitting,
                      inputProps: { min: 0.01, step: '0.01' }
                    })}
                  </div>
                )}
                <Controller
                  name='salary_currency'
                  control={control}
                  render={({ field: controllerField }) => (
                    <CustomTextField
                      {...controllerField}
                      select
                      required
                      className={compensationFieldSpan}
                      label={dictionary.fields.currency}
                      disabled={isLockedHrmContract || isSubmitting}
                      onChange={event => {
                        controllerField.onChange(event)
                        setValue(
                          'salary_exchange_rate',
                          event.target.value === 'AFN' ? '1' : String(formOptions.exchangeRate || 65),
                          { shouldDirty: true, shouldValidate: true }
                        )
                      }}
                    >
                      <MenuItem value='AFN'>AFN</MenuItem>
                      <MenuItem value='USD'>USD</MenuItem>
                    </CustomTextField>
                  )}
                />
                <div className={compensationFieldSpan}>
                  {field('salary_exchange_rate', dictionary.fields.exchangeRate, {
                    type: 'number',
                    disabled: isLockedHrmContract || isSubmitting || salaryCurrency === 'AFN',
                    inputProps: { min: 0.0001, step: '0.0001' }
                  })}
                </div>
              </div>
              {compensationType !== 'FIXED' && (
                <div className='col-span-12 w-full grid grid-cols-12 gap-4 [&>*]:col-span-12 md:[&>*]:col-span-4'>
                  {selectField(
                    'project_pay_type',
                    dictionary.fields.projectPayType,
                    ['FIXED', 'PERCENTAGE'].map(value => ({
                      id: value,
                      label: dictionary.compensation.projectPayTypes[value]
                    })),
                    { disabled: isLockedHrmContract }
                  )}
                  {field(
                    'project_pay_value',
                    projectPayType === 'PERCENTAGE'
                      ? dictionary.fields.projectPercentage
                      : dictionary.fields.projectAmount,
                    {
                      type: 'number',
                      disabled: isLockedHrmContract || isSubmitting,
                      inputProps: {
                        min: 0.01,
                        max: projectPayType === 'PERCENTAGE' ? 100 : undefined,
                        step: '0.01'
                      }
                    }
                  )}
                  {selectField(
                    'project_pay_trigger',
                    dictionary.fields.earningTrigger,
                    ['PROJECT_APPROVED', 'PAYMENT_COLLECTED'].map(value => ({
                      id: value,
                      label: dictionary.compensation.triggers[value]
                    })),
                    { disabled: isLockedHrmContract }
                  )}
                </div>
              )}
            </div>,
            <div key='hrm-probation-terms-fields' className='contents'>
              <FormSectionTitle>{dictionary.form.termsSection}</FormSectionTitle>
              <div className='col-span-12 w-full grid grid-cols-12 gap-4 [&>*]:col-span-12 md:[&>*]:col-span-4'>
                {field('probation_days', dictionary.fields.probationDays, {
                  type: 'number',
                  disabled: isLockedHrmContract || isSubmitting,
                  inputProps: { min: 1, step: '1' }
                })}
                {field('notice_period_days', dictionary.fields.noticePeriodDays, {
                  type: 'number',
                  disabled: isLockedHrmContract || isSubmitting,
                  inputProps: { min: 1, step: '1' }
                })}
                {field('annual_leave_days', dictionary.fields.annualLeaveDays, {
                  type: 'number',
                  disabled: isLockedHrmContract || isSubmitting,
                  inputProps: { min: 0, step: '1' }
                })}
              </div>
              <div className='form-field-full contract-form-field-pair'>
                {selectField('template_id', dictionary.fields.template, formOptions.templates || [], {
                  disabled: isLockedHrmContract
                })}
                {legalClausesField}
              </div>
            </div>
          ]}

          {targetCategory === 'CUSTOMER' && (
            <>
              <div className='col-span-12 w-full grid grid-cols-12 gap-4 [&>*]:col-span-12 md:[&>*]:col-span-4'>
                {clientField}
                {selectField(
                  'lead_id',
                  dictionary.fields.linkedLead,
                  (formOptions.leads || []).map(lead => ({ ...lead, label: lead.title }))
                )}
                {field('title', dictionary.fields.title)}
              </div>
              <div className='form-field-full contract-form-field-pair'>
                {selectField('template_id', dictionary.fields.agreementTemplate, formOptions.templates || [])}
                {legalClausesField}
              </div>
            </>
          )}

          {targetCategory === 'OTHERS' && (
            <>
              <div className='col-span-12 w-full grid grid-cols-12 gap-4 [&>*]:col-span-12 md:[&>*]:col-span-4'>
                <Controller
                  name='vendor_id'
                  control={control}
                  render={({ field }) => (
                    <SearchableSelect
                      options={formOptions.vendors || []}
                      value={field.value || ''}
                      onChange={(vendorId, vendor) => {
                        field.onChange(vendorId)

                        if (!vendor) {
                          setValue('vendor_name', '', { shouldDirty: true, shouldValidate: true })
                          setValue('vendor_contact_name', '', { shouldDirty: true, shouldValidate: true })
                          setValue('vendor_contact_email', '', { shouldDirty: true, shouldValidate: true })
                          setValue('vendor_phone', '', { shouldDirty: true })
                          setValue('vendor_address', '', { shouldDirty: true })

                          return
                        }

                        setValue('vendor_name', vendor.company_name, { shouldValidate: true })
                        setValue('vendor_contact_name', vendor.contact_name, { shouldValidate: true })
                        setValue('vendor_contact_email', vendor.email, { shouldValidate: true })
                        setValue('vendor_phone', vendor.phone || '')
                        setValue('vendor_address', vendor.address || '')
                      }}
                      getOptionLabel={vendor => vendor.company_name}
                      label={dictionary.fields.existingVendor}
                      renderOption={(props, vendor) => (
                        <li {...props} key={vendor.id}>
                          <div>
                            <Typography variant='body2'>{vendor.company_name}</Typography>
                            <Typography variant='caption' color='text.secondary'>
                              {vendor.contact_name} <>&middot;</> {vendor.email}
                            </Typography>
                          </div>
                        </li>
                      )}
                    />
                  )}
                />
                {field('vendor_name', dictionary.fields.vendorName)}
                {selectField(
                  'account_manager_id',
                  dictionary.fields.internalOwner,
                  (formOptions.staff || []).map(person => ({
                    ...person,
                    label: `${person.full_name}${person.position ? ` - ${person.position}` : ''}`
                  }))
                )}
              </div>
              <div className='col-span-12 w-full grid grid-cols-12 gap-4 [&>*]:col-span-12 md:[&>*]:col-span-4'>
                {field('vendor_contact_name', dictionary.fields.vendorRepresentative)}
                {field('vendor_contact_email', dictionary.fields.vendorEmail, { type: 'email' })}
                {field('vendor_phone', dictionary.fields.vendorPhone)}
              </div>
              {field('vendor_address', dictionary.fields.vendorAddress, { multiline: true, minRows: 2 })}
            </>
          )}

          {targetCategory === 'OTHERS' && (
            <>
              <div className='col-span-12 w-full grid grid-cols-12 gap-4 [&>*]:col-span-12 md:[&>*]:col-span-4'>
                {field('title', dictionary.fields.agreementTitle)}
                {selectField('contract_type_id', dictionary.fields.contractType, typeOptions)}
                {selectField('country_id', dictionary.fields.countryJurisdiction, countryOptions)}
              </div>
              <div className='col-span-12 w-full grid grid-cols-12 gap-4 [&>*]:col-span-12 md:[&>*]:col-span-4'>
                {field('start_date', dictionary.fields.startDate, {
                  type: 'date',
                  slotProps: { inputLabel: { shrink: true } }
                })}
                <DateDurationHelper
                  labels={dictionary.durationHelper}
                  startDate={startDate}
                  endDate={endDate}
                  durationId={durationId}
                  durationOptions={durations}
                  locale={locale}
                  onDurationChange={value => setValue('contract_duration', value, { shouldDirty: true })}
                  onEndDateChange={value => setValue('end_date', value, { shouldDirty: true, shouldValidate: true })}
                />
                {field('end_date', dictionary.fields.endDate, {
                  type: 'date',
                  slotProps: { inputLabel: { shrink: true } }
                })}
              </div>
              <div className='form-field-full contract-form-field-pair'>
                {selectField('template_id', dictionary.fields.template, formOptions.templates || [])}
                {legalClausesField}
              </div>
            </>
          )}

          {targetCategory === 'CUSTOMER' && (
            <>
              <div className='col-span-12 w-full grid grid-cols-12 gap-4 [&>*]:col-span-12 md:[&>*]:col-span-6'>
                {selectField('contract_type_id', dictionary.fields.contractType, typeOptions)}
                {field('start_date', dictionary.fields.startDate, {
                  type: 'date',
                  slotProps: { inputLabel: { shrink: true } }
                })}
                <DateDurationHelper
                  labels={dictionary.durationHelper}
                  startDate={startDate}
                  endDate={endDate}
                  durationId={durationId}
                  durationOptions={durations}
                  locale={locale}
                  onDurationChange={value => setValue('contract_duration', value, { shouldDirty: true })}
                  onEndDateChange={value => setValue('end_date', value, { shouldDirty: true, shouldValidate: true })}
                />
                {field('end_date', dictionary.fields.endDate, {
                  type: 'date',
                  slotProps: { inputLabel: { shrink: true } }
                })}
                {field('total_amount', dictionary.fields.amount, {
                  type: 'number',
                  inputProps: { min: 0, step: '0.01' }
                })}
                <Controller
                  name='currency'
                  control={control}
                  render={({ field }) => (
                    <CustomTextField {...field} select required label={dictionary.fields.currency}>
                      <MenuItem value='AFN'>AFN</MenuItem>
                      <MenuItem value='USD'>USD</MenuItem>
                    </CustomTextField>
                  )}
                />
                {field('exchange_rate', dictionary.fields.exchangeRate, {
                  type: 'number',
                  inputProps: { min: 0, step: '0.0001' }
                })}
                <Controller
                  name='auto_renew'
                  control={control}
                  render={({ field }) => (
                    <FormControlLabel
                      className='m-0 min-bs-10 self-center'
                      control={
                        <Switch
                          checked={Boolean(field.value)}
                          onChange={event => field.onChange(event.target.checked)}
                        />
                      }
                      label={
                        <Tooltip title={dictionary.fields.autoRenewTooltip}>
                          <span>{dictionary.fields.autoRenew}</span>
                        </Tooltip>
                      }
                    />
                  )}
                />
              </div>
            </>
          )}

          {targetCategory === 'OTHERS' && (
            <>
              <div className='form-field-full col-span-12 w-full rounded border border-divider p-4'>
                <div className='col-span-12 w-full grid grid-cols-12 gap-4 [&>*]:col-span-12 md:[&>*]:col-span-4'>
                  {field('total_amount', dictionary.fields.contractAmount, {
                    type: 'number',
                    inputProps: { min: 0, step: '0.01' }
                  })}
                  <Controller
                    name='currency'
                    control={control}
                    render={({ field }) => (
                      <CustomTextField {...field} select required label={dictionary.fields.currency}>
                        <MenuItem value='AFN'>AFN</MenuItem>
                        <MenuItem value='USD'>USD</MenuItem>
                      </CustomTextField>
                    )}
                  />
                  {field('exchange_rate', dictionary.fields.exchangeRate, {
                    type: 'number',
                    inputProps: { min: 0, step: '0.0001' }
                  })}
                  <div className='md:!col-span-12'>
                    <Controller
                      name='auto_renew'
                      control={control}
                      render={({ field }) => (
                        <FormControlLabel
                          className='m-0 min-bs-10 self-center'
                          control={
                            <Switch
                              checked={Boolean(field.value)}
                              onChange={event => field.onChange(event.target.checked)}
                            />
                          }
                          label={
                            <Tooltip title={dictionary.fields.autoRenewTooltip}>
                              <span>{dictionary.fields.autoRenew}</span>
                            </Tooltip>
                          }
                        />
                      )}
                    />
                  </div>
                </div>
              </div>
            </>
          )}

          {isTerminatedHrmContract && (
            <div className='col-span-12 w-full grid grid-cols-12 gap-4 [&>*]:col-span-12 md:[&>*]:col-span-6'>
              {field('termination_date', dictionary.fields.terminationDate, {
                type: 'date',
                disabled: true,
                slotProps: { inputLabel: { shrink: true } }
              })}
              {field('termination_reason', dictionary.fields.terminationReason, {
                disabled: true,
                inputProps: { maxLength: 2000 }
              })}
            </div>
          )}
        </FormSectionCards>
        <div className='form-surface-actions -mx-5 -mb-5 mt-auto flex justify-end gap-3 px-5 pt-5'>
          <Button variant='tonal' color='secondary' onClick={onClose} disabled={isSubmitting}>
            {dictionary.actions.cancel}
          </Button>
          <Button type='submit' variant='contained' disabled={isSubmitting || isLockedHrmContract}>
            <LoadingButtonContent loading={isSubmitting} loadingLabel={dictionary.actions.saving}>
              {contract ? dictionary.actions.save : dictionary.actions.create}
            </LoadingButtonContent>
          </Button>
        </div>
      </form>
    </FormModal>
  )
}

export default ContractFormDrawer
