'use client'

import { useEffect, useMemo } from 'react'

import Button from '@mui/material/Button'
import Chip from '@mui/material/Chip'
import Divider from '@mui/material/Divider'
import IconButton from '@mui/material/IconButton'
import MenuItem from '@mui/material/MenuItem'
import Tooltip from '@mui/material/Tooltip'
import Typography from '@mui/material/Typography'
import { valibotResolver } from '@hookform/resolvers/valibot'
import { Controller, useForm, useWatch } from 'react-hook-form'
import { toast } from 'sonner'

import CustomTextField from '@core/components/mui/TextField'
import { createStaffContract, updateStaffContract } from '@/actions/hrm/contracts'
import DateDurationHelper from '@/components/contracts/DateDurationHelper'
import LoadingButtonContent from '@/components/LoadingButtonContent'
import FormModal from '@/components/dialogs/FormModal'
import FormSectionCards, { FormSectionTitle } from '@/components/forms/FormSectionCards'
import NativeDateTimeInput from '@/components/inputs/NativeDateTimeInput'
import SearchableSelect from '@/components/ui/SearchableSelect'
import { createStaffContractSchema } from '@/schemas/hrm/contracts'
import { formatStatusLabel } from '@/utils/formatStatusLabel'

const toInputDate = value => (value ? new Date(value).toISOString().slice(0, 10) : '')

const getDefaultValues = (contract, statuses, setup = {}) => ({
  staff_id: contract?.staff_id || '',
  contract_type_id: contract?.contract_type_id || '',
  template_id: contract?.contract_type?.category === 'CONTRACT_POLICY' ? contract.contract_type_id : '',
  contract_duration: contract?.duration_id || '',
  legal_clause_ids: Array.isArray(contract?.legal_clause_ids) ? contract.legal_clause_ids : [],
  start_date: toInputDate(contract?.start_date) || new Date().toISOString().slice(0, 10),
  end_date: toInputDate(contract?.end_date),
  probation_days: String(contract?.probation_days ?? 90),
  notice_period_days: String(contract?.notice_period_days ?? 30),
  annual_leave_days: String(contract?.annual_leave_days ?? 25),
  compensation_type: contract?.compensation_type || 'FIXED',
  base_salary: contract?.base_salary || '',
  salary_currency: contract?.salary_currency || setup.currency_code || 'AFN',
  salary_exchange_rate: contract?.salary_exchange_rate || String(setup.usd_afn_exchange_rate || 65),
  project_pay_type: contract?.project_pay_type || 'NONE',
  project_pay_value: contract?.project_pay_value || '0',
  project_pay_trigger: contract?.project_pay_trigger || 'PROJECT_APPROVED',
  document_url: contract?.document_url || '',
  status_id: contract?.status_id || statuses.find(status => status.value === 'DRAFT')?.id || statuses[0]?.id || ''
})

const withCurrentOption = (options, currentOption) => {
  if (!currentOption || options.some(option => option.id === currentOption.id)) return options

  return [...options, currentOption]
}

const TEMPLATE_FIELDS = [
  ['staffName', '{STAFF_NAME}'],
  ['tazkira', '{TAZKIRA_NO}'],
  ['position', '{POSITION}'],
  ['salary', '{BASE_SALARY}'],
  ['startDate', '{START_DATE}'],
  ['companyName', '{COMPANY_NAME}']
]

const StaffContractDrawer = ({ open, contract, options, locale, dictionary, onClose, onSaved }) => {
  const staffOptions = useMemo(
    () => withCurrentOption(options.staff, contract?.staff),
    [contract?.staff, options.staff]
  )

  const contractTypeOptions = useMemo(
    () => withCurrentOption(options.contractTypes || [], contract?.contract_type),
    [contract?.contract_type, options.contractTypes]
  )

  const statusOptions = useMemo(
    () => withCurrentOption(options.statuses, contract?.status),
    [contract?.status, options.statuses]
  )

  const {
    control,
    register,
    handleSubmit,
    reset,
    setValue,
    formState: { errors, isSubmitting }
  } = useForm({
    resolver: valibotResolver(createStaffContractSchema(dictionary.validation)),
    defaultValues: getDefaultValues(contract, statusOptions, options.setup)
  })

  const staffId = useWatch({ control, name: 'staff_id' })
  const startDate = useWatch({ control, name: 'start_date' })
  const endDate = useWatch({ control, name: 'end_date' })
  const durationId = useWatch({ control, name: 'contract_duration' })
  const compensationType = useWatch({ control, name: 'compensation_type' })
  const projectPayType = useWatch({ control, name: 'project_pay_type' })
  const salaryCurrency = useWatch({ control, name: 'salary_currency' })
  const configuredDurations = options.options?.CONTRACT_DURATION
  const durationOptions = useMemo(() => configuredDurations || [], [configuredDurations])
  const selectedStaff = staffOptions.find(staff => staff.id === staffId) || null

  useEffect(() => {
    if (!open) return

    const resetValues = getDefaultValues(contract, statusOptions, options.setup)

    reset(resetValues)
  }, [contract, open, options, reset, statusOptions])

  const handleStaffChange = selectedId => setValue('staff_id', selectedId, { shouldDirty: true, shouldValidate: true })

  const submitForm = async values => {
    try {
      const payload = { ...values, locale }

      const result = contract ? await updateStaffContract(contract.id, payload) : await createStaffContract(payload)

      if (!result.success) {
        toast.error(result.error)

        return
      }

      toast.success(result.message)
      onSaved(result.data)
      onClose()
    } catch {
      toast.error(dictionary.messages.operationFailed)
    }
  }

  return (
    <FormModal size='4xl' open={open} onClose={isSubmitting ? undefined : onClose}>
      <div className='form-surface-header flex items-start justify-between gap-4 border-be border-divider p-6'>
        <div>
          <Typography variant='h5'>{contract ? dictionary.drawer.editTitle : dictionary.drawer.addTitle}</Typography>
          <Typography color='text.secondary'>{dictionary.drawer.description}</Typography>
        </div>
        <IconButton onClick={onClose} disabled={isSubmitting} aria-label={dictionary.actions.close}>
          <i className='tabler-x' />
        </IconButton>
      </div>
      <Divider />
      <form className='form-surface-scroll flex flex-1 flex-col gap-5 p-5 ' onSubmit={handleSubmit(submitForm)}>
        <FormSectionCards labels={[dictionary.tabs?.general || 'Contract assignment']}>
          <FormSectionTitle>{dictionary.sections.contractInformation}</FormSectionTitle>
          {contract && (
            <CustomTextField
              fullWidth
              disabled
              label={dictionary.fields.contractNumber}
              value={contract.contract_number}
            />
          )}
          <div className='form-field-full grid grid-cols-12 gap-5 [&>*]:col-span-12 md:[&>*]:col-span-6'>
            <Controller
              name='staff_id'
              control={control}
              render={({ field }) => (
                <SearchableSelect
                  disabled={isSubmitting}
                  error={Boolean(errors.staff_id)}
                  getOptionLabel={staff => staff.full_name}
                  helperText={errors.staff_id?.message}
                  label={dictionary.fields.staffMember}
                  options={staffOptions}
                  required
                  value={field.value || ''}
                  onChange={handleStaffChange}
                />
              )}
            />
            <Controller
              name='contract_type_id'
              control={control}
              render={({ field }) => (
                <SearchableSelect
                  disabled={isSubmitting}
                  error={Boolean(errors.contract_type_id)}
                  getOptionLabel={type => type.label}
                  helperText={errors.contract_type_id?.message}
                  label={dictionary.fields.contractType}
                  options={contractTypeOptions}
                  required
                  value={field.value || ''}
                  onChange={field.onChange}
                />
              )}
            />
          </div>
          {selectedStaff && (
            <div className='rounded border border-primary/20 bg-primaryLighter p-4'>
              <Typography variant='caption' color='text.secondary'>
                {dictionary.fields.position}
              </Typography>
              <Typography className='font-medium'>{selectedStaff.position || '—'}</Typography>
            </div>
          )}
          <div className='grid grid-cols-1 md:grid-cols-3 gap-5'>
            <NativeDateTimeInput
              fullWidth
              required
              locale={locale}
              label={dictionary.fields.startDate}
              slotProps={{ inputLabel: { shrink: true } }}
              error={Boolean(errors.start_date)}
              helperText={errors.start_date?.message}
              {...register('start_date')}
            />
            <DateDurationHelper
              labels={dictionary.durationHelper}
              startDate={startDate}
              endDate={endDate}
              durationId={durationId}
              durationOptions={durationOptions}
              locale={locale}
              onDurationChange={value => setValue('contract_duration', value, { shouldDirty: true })}
              onEndDateChange={value => setValue('end_date', value, { shouldDirty: true, shouldValidate: true })}
            />
            <NativeDateTimeInput
              fullWidth
              required
              locale={locale}
              label={dictionary.fields.endDate}
              slotProps={{ inputLabel: { shrink: true } }}
              error={Boolean(errors.end_date)}
              helperText={errors.end_date?.message}
              {...register('end_date')}
            />
          </div>
          <Controller
            name='status_id'
            control={control}
            render={({ field }) => (
              <CustomTextField
                {...field}
                select
                fullWidth
                required
                className='form-field-full'
                label={dictionary.fields.status}
                value={field.value || ''}
                error={Boolean(errors.status_id)}
                helperText={errors.status_id?.message}
              >
                {statusOptions.map(status => (
                  <MenuItem key={status.id} value={status.id}>
                    {formatStatusLabel(status.value, dictionary.status[status.value] || status.label)}
                  </MenuItem>
                ))}
              </CustomTextField>
            )}
          />

          <FormSectionTitle>{dictionary.compensation.title}</FormSectionTitle>
          <Typography className='form-field-full' variant='body2' color='text.secondary'>
            {dictionary.compensation.description}
          </Typography>
          <div className='form-field-full grid grid-cols-12 gap-5'>
            <Controller
              name='compensation_type'
              control={control}
              render={({ field }) => (
                <CustomTextField
                  {...field}
                  select
                  required
                  className='col-span-12 md:col-span-4'
                  label={dictionary.fields.compensationType}
                  error={Boolean(errors.compensation_type)}
                  helperText={errors.compensation_type?.message}
                  onChange={event => {
                    field.onChange(event)
                    const nextType = event.target.value

                    if (nextType === 'FIXED') {
                      setValue('project_pay_type', 'NONE', { shouldDirty: true })
                      setValue('project_pay_value', '0', { shouldDirty: true })
                    } else if (projectPayType === 'NONE') {
                      setValue('project_pay_type', 'FIXED', { shouldDirty: true, shouldValidate: true })
                    }

                    if (nextType === 'PROJECT_ONLY') setValue('base_salary', '0', { shouldDirty: true })
                  }}
                >
                  {['FIXED', 'PROJECT_ONLY', 'FIXED_PLUS_PROJECT'].map(type => (
                    <MenuItem key={type} value={type}>
                      {dictionary.compensation.types[type]}
                    </MenuItem>
                  ))}
                </CustomTextField>
              )}
            />
            {compensationType !== 'PROJECT_ONLY' && (
              <CustomTextField
                required
                type='number'
                className='col-span-12 md:col-span-4'
                label={dictionary.fields.baseSalary}
                slotProps={{ htmlInput: { min: 0.01, step: 0.01 } }}
                error={Boolean(errors.base_salary)}
                helperText={errors.base_salary?.message}
                {...register('base_salary')}
              />
            )}
            <Controller
              name='salary_currency'
              control={control}
              render={({ field }) => (
                <CustomTextField
                  {...field}
                  select
                  required
                  className='col-span-12 md:col-span-2'
                  label={dictionary.fields.currency}
                  onChange={event => {
                    field.onChange(event)
                    setValue(
                      'salary_exchange_rate',
                      event.target.value === 'AFN' ? '1' : String(options.setup.usd_afn_exchange_rate || 65),
                      { shouldDirty: true, shouldValidate: true }
                    )
                  }}
                >
                  <MenuItem value='AFN'>AFN</MenuItem>
                  <MenuItem value='USD'>USD</MenuItem>
                </CustomTextField>
              )}
            />
            <CustomTextField
              required
              type='number'
              className='col-span-12 md:col-span-2'
              disabled={salaryCurrency === 'AFN'}
              label={dictionary.fields.exchangeRate}
              slotProps={{ htmlInput: { min: 0.0001, step: 0.0001 } }}
              error={Boolean(errors.salary_exchange_rate)}
              helperText={errors.salary_exchange_rate?.message}
              {...register('salary_exchange_rate')}
            />
          </div>

          {compensationType !== 'FIXED' && (
            <div className='form-field-full grid grid-cols-12 gap-5'>
              <Controller
                name='project_pay_type'
                control={control}
                render={({ field }) => (
                  <CustomTextField
                    {...field}
                    select
                    required
                    className='col-span-12 md:col-span-4'
                    label={dictionary.fields.projectPayType}
                  >
                    {['FIXED', 'PERCENTAGE'].map(type => (
                      <MenuItem key={type} value={type}>
                        {dictionary.compensation.projectPayTypes[type]}
                      </MenuItem>
                    ))}
                  </CustomTextField>
                )}
              />
              <CustomTextField
                required
                type='number'
                className='col-span-12 md:col-span-4'
                label={
                  projectPayType === 'PERCENTAGE'
                    ? dictionary.fields.projectPercentage
                    : dictionary.fields.projectAmount
                }
                slotProps={{
                  htmlInput: { min: 0.01, max: projectPayType === 'PERCENTAGE' ? 100 : undefined, step: 0.01 }
                }}
                error={Boolean(errors.project_pay_value)}
                helperText={errors.project_pay_value?.message}
                {...register('project_pay_value')}
              />
              <Controller
                name='project_pay_trigger'
                control={control}
                render={({ field }) => (
                  <CustomTextField
                    {...field}
                    select
                    required
                    className='col-span-12 md:col-span-4'
                    label={dictionary.fields.earningTrigger}
                  >
                    {['PROJECT_APPROVED', 'PAYMENT_COLLECTED'].map(trigger => (
                      <MenuItem key={trigger} value={trigger}>
                        {dictionary.compensation.triggers[trigger]}
                      </MenuItem>
                    ))}
                  </CustomTextField>
                )}
              />
            </div>
          )}

          <FormSectionTitle>{dictionary.sections.probationAndTerms}</FormSectionTitle>

          <div className='form-field-full contract-form-field-pair'>
            <Controller
              name='template_id'
              control={control}
              render={({ field }) => (
                <SearchableSelect
                  disabled={isSubmitting}
                  error={Boolean(errors.template_id)}
                  getOptionLabel={policy => policy.label}
                  helperText={errors.template_id?.message}
                  label={dictionary.fields.template || dictionary.fields.contractType}
                  options={options.policies}
                  required
                  value={field.value || ''}
                  onChange={field.onChange}
                />
              )}
            />
            <Controller
              name='legal_clause_ids'
              control={control}
              render={({ field }) => (
                <SearchableSelect
                  multiple
                  getOptionLabel={clause => clause.label}
                  label={dictionary.fields.legalClauses}
                  options={options.clauses || []}
                  value={field.value || []}
                  onChange={field.onChange}
                />
              )}
            />
          </div>
          <div className='form-field-full grid grid-cols-1 gap-5 md:!grid-cols-3 [&>*]:col-span-1 md:[&>*]:!col-span-1'>
            <CustomTextField
              fullWidth
              required
              type='number'
              slotProps={{ htmlInput: { min: 0, step: 1 } }}
              label={dictionary.fields.probationDays}
              error={Boolean(errors.probation_days)}
              helperText={errors.probation_days?.message}
              {...register('probation_days')}
            />
            <CustomTextField
              fullWidth
              required
              type='number'
              slotProps={{ htmlInput: { min: 0, step: 1 } }}
              label={dictionary.fields.noticePeriodDays}
              error={Boolean(errors.notice_period_days)}
              helperText={errors.notice_period_days?.message}
              {...register('notice_period_days')}
            />
            <CustomTextField
              fullWidth
              required
              type='number'
              slotProps={{ htmlInput: { min: 0, step: 1 } }}
              label={dictionary.fields.annualLeaveDays}
              error={Boolean(errors.annual_leave_days)}
              helperText={errors.annual_leave_days?.message}
              {...register('annual_leave_days')}
            />
          </div>
          <div className='rounded border border-primary/20 bg-primaryLighter p-4'>
            <div className='mb-3 flex items-start gap-3'>
              <i className='tabler-sparkles mt-0.5 text-primary' />
              <div>
                <Typography className='font-medium' color='text.primary'>
                  {dictionary.drawer.templateHelpTitle}
                </Typography>
                <Typography variant='body2' color='text.secondary'>
                  {dictionary.drawer.templateHelpSubtitle}
                </Typography>
              </div>
            </div>
            <div className='flex flex-wrap gap-2'>
              {TEMPLATE_FIELDS.map(([key, variable]) => (
                <Tooltip key={key} title={variable} arrow>
                  <Chip size='small' variant='tonal' color='primary' label={dictionary.drawer.templateFields[key]} />
                </Tooltip>
              ))}
            </div>
          </div>
        </FormSectionCards>
        <div className='form-surface-actions -mx-6 -mb-6 mt-auto flex justify-end gap-3 p-4'>
          <Button type='button' variant='tonal' color='secondary' onClick={onClose} disabled={isSubmitting}>
            {dictionary.actions.cancel}
          </Button>
          <Button type='submit' variant='contained' disabled={isSubmitting}>
            <LoadingButtonContent loading={isSubmitting} loadingLabel={dictionary.actions.saving}>
              {contract ? dictionary.actions.saveChanges : dictionary.actions.create}
            </LoadingButtonContent>
          </Button>
        </div>
      </form>
    </FormModal>
  )
}

export default StaffContractDrawer
