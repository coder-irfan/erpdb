'use client'

import { useEffect, useMemo } from 'react'

import Alert from '@mui/material/Alert'
import { valibotResolver } from '@hookform/resolvers/valibot'
import Button from '@mui/material/Button'
import FormControlLabel from '@mui/material/FormControlLabel'
import IconButton from '@mui/material/IconButton'
import MenuItem from '@mui/material/MenuItem'
import Switch from '@mui/material/Switch'
import Typography from '@mui/material/Typography'
import { Controller, useFieldArray, useForm, useWatch } from 'react-hook-form'
import { toast } from 'sonner'

import CustomTextField from '@core/components/mui/TextField'
import { createContract, updateContract } from '@/actions/contracts'
import FormModal from '@/components/dialogs/FormModal'
import CustomDatePicker from '@/components/inputs/CustomDatePicker'
import LoadingButtonContent from '@/components/LoadingButtonContent'
import SearchableSelect from '@/components/ui/SearchableSelect'
import { createContractSchema } from '@/schemas/contracts'
import { calculateContractEndDate, formatContractDuration, toDateInputValue } from '@/utils/contractDuration'
import {
  applyExtendFeeToRenewalPricing,
  parseHostingContractMetadata,
  serializeHostingContractMetadata
} from '@/utils/hostingContractMetadata'

const firstOption = options => options.find(item => item.is_default)?.id || options[0]?.id || ''
const draftStatusId = options => options.find(item => item.value === 'DRAFT')?.id || firstOption(options)
const newHostingItem = () => ({ planId: '', storageGb: '', emailAccounts: '', quantity: 1, unitPrice: '' })
const newDomainItem = () => ({ domainName: '', tld: '', quantity: 1, unitPrice: '' })

const emptyValues = options => ({
  client_id: '',
  title: '',
  contract_type_id: firstOption(options.options.CONTRACT_TYPE_CUSTOMER || options.options.CONTRACT_TYPES || []),
  template_id: firstOption(options.templates || []),
  legal_clause_ids: [],
  contract_duration: '',
  start_date: toDateInputValue(new Date()),
  end_date: '',
  currency: options.baseCurrency || 'AFN',
  exchange_rate: String(options.exchangeRate || '65'),
  status_id: draftStatusId(options.options.CONTRACT_STATUS || []),
  include_hosting: true,
  include_domain: true,
  hosting_items: [newHostingItem()],
  domain_items: [newDomainItem()],
  extend_fee: '',
  note: '',
  end_date_mode: 'AUTO'
})

const Section = ({ title, children }) => (
  <section className='form-section-card'>
    <h4 className='form-section-heading'>{title}</h4>
    <div>{children}</div>
  </section>
)

const HostingContractDrawer = ({
  open,
  contract,
  renewalSource = null,
  formOptions,
  locale,
  dictionary,
  hostingDictionary: h = {},
  onClose,
  onSaved
}) => {
  const baseResolver = useMemo(
    () => valibotResolver(createContractSchema(dictionary.validation)),
    [dictionary.validation]
  )

  const {
    control,
    handleSubmit,
    reset,
    setValue,
    formState: { errors, isSubmitting }
  } = useForm({
    resolver: async (values, context, options) => {
      const result = await baseResolver(
        { ...values, target_category: 'CUSTOMER', service_metadata: {} },
        context,
        options
      )

      return Object.keys(result.errors).length ? result : { ...result, values: { ...values, ...result.values } }
    },
    defaultValues: emptyValues(formOptions)
  })

  const hostingArray = useFieldArray({ control, name: 'hosting_items' })
  const domainArray = useFieldArray({ control, name: 'domain_items' })
  const startDate = useWatch({ control, name: 'start_date' })
  const durationId = useWatch({ control, name: 'contract_duration' })
  const endDateMode = useWatch({ control, name: 'end_date_mode' })
  const currency = useWatch({ control, name: 'currency' })
  const includeHosting = useWatch({ control, name: 'include_hosting' })
  const includeDomain = useWatch({ control, name: 'include_domain' })
  const hostingItems = useWatch({ control, name: 'hosting_items' }) || []
  const domainItems = useWatch({ control, name: 'domain_items' }) || []

  const durations = useMemo(() => formOptions.options.CONTRACT_DURATION || [], [formOptions.options.CONTRACT_DURATION])

  const hostingPlans = formOptions.options.HOSTING_PLAN || []
  const domainTlds = formOptions.options.DOMAIN_TLD || []
  const serviceType = formOptions.serviceTypes?.find(option => option.value === 'HOSTING_DOMAIN')
  const isRenewal = Boolean(renewalSource && !contract)
  const savedRenewalFee = Number(parseHostingContractMetadata(renewalSource?.service_metadata).extendFee || 0)

  const hostingTotal = includeHosting
    ? hostingItems.reduce((sum, item) => sum + Number(item.quantity || 0) * Number(item.unitPrice || 0), 0)
    : 0

  const domainTotal = includeDomain
    ? domainItems.reduce((sum, item) => sum + Number(item.quantity || 0) * Number(item.unitPrice || 0), 0)
    : 0

  const grandTotal = hostingTotal + domainTotal

  useEffect(() => {
    if (!open) return
    const sourceContract = contract || renewalSource
    const metadata = parseHostingContractMetadata(sourceContract?.service_metadata)
    const renewalMetadata = isRenewal ? applyExtendFeeToRenewalPricing(metadata) : metadata
    const renewalStartDate = sourceContract?.end_date ? new Date(sourceContract.end_date) : null

    if (isRenewal && renewalStartDate) renewalStartDate.setUTCDate(renewalStartDate.getUTCDate() + 1)

    reset(
      sourceContract
        ? {
            ...emptyValues(formOptions),
            ...(isRenewal && { previous_contract_id: sourceContract.id }),
            client_id: sourceContract.client_id || '',
            title: sourceContract.title || '',
            contract_type_id: sourceContract.contract_type_id || '',
            template_id: sourceContract.template_id || '',
            legal_clause_ids: sourceContract.legal_clause_ids || [],
            contract_duration: sourceContract.contract_duration || '',
            start_date: toDateInputValue(renewalStartDate || sourceContract.start_date),
            end_date: isRenewal ? '' : toDateInputValue(sourceContract.end_date),
            currency: sourceContract.currency || 'AFN',
            exchange_rate: String(sourceContract.exchange_rate || formOptions.exchangeRate || '65'),
            status_id: isRenewal ? draftStatusId(formOptions.options.CONTRACT_STATUS || []) : sourceContract.status_id || '',
            include_hosting: renewalMetadata.includeHosting,
            include_domain: renewalMetadata.includeDomain,
            hosting_items: renewalMetadata.hostingItems.length ? renewalMetadata.hostingItems : [],
            domain_items: renewalMetadata.domainItems.length ? renewalMetadata.domainItems : [],

            // The source term's Extend Fee is now this draft's actual price.
            // Leave the new term's Extend Fee empty for the following renewal.
            extend_fee: isRenewal ? '' : metadata.extendFee,
            note: renewalMetadata.note,
            end_date_mode: renewalMetadata.endDateMode
          }
        : emptyValues(formOptions)
    )
  }, [contract, formOptions, isRenewal, open, renewalSource, reset])

  useEffect(() => {
    if (endDateMode !== 'AUTO' || !startDate || !durationId) return

    const calculated = calculateContractEndDate(
      startDate,
      durations.find(option => option.id === durationId)
    )

    if (calculated) setValue('end_date', toDateInputValue(calculated), { shouldValidate: true })
  }, [durationId, durations, endDateMode, setValue, startDate])

  const submit = async values => {
    if (!serviceType) return toast.error(h.serviceTypeMissing || 'Hosting & Domain service type is not configured.')

    let metadata

    try {
      metadata = serializeHostingContractMetadata({
        includeHosting: values.include_hosting,
        includeDomain: values.include_domain,
        hostingItems: values.hosting_items,
        domainItems: values.domain_items,
        extendFee: values.extend_fee,
        note: values.note,
        endDateMode: values.end_date_mode
      })
    } catch (error) {
      return toast.error(error.message)
    }

    const payload = {
      ...values,
      status_id: contract?.status_id || draftStatusId(formOptions.options.CONTRACT_STATUS || []),
      service_type_id: serviceType.id,
      service_metadata: metadata,
      locale
    }

    ;[
      'include_hosting',
      'include_domain',
      'hosting_items',
      'domain_items',
      'extend_fee',
      'note',
      'end_date_mode',
      'total_amount'
    ].forEach(key => delete payload[key])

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
      <div className='form-surface-header flex items-start justify-between border-be border-divider p-5'>
        <div>
          <Typography variant='h5'>{contract ? h.editTitle : isRenewal ? h.renewTitle : h.newTitle}</Typography>
          <Typography color='text.secondary'>{isRenewal ? h.renewalDescription : h.description}</Typography>
        </div>
        <IconButton onClick={onClose} disabled={isSubmitting}>
          <i className='tabler-x' />
        </IconButton>
      </div>
      <form className='form-surface-scroll flex flex-1 flex-col gap-5 p-5' onSubmit={handleSubmit(submit)} noValidate>
        {isRenewal && (
          <Alert severity='info'>
            {(h.renewalSource || 'Renewal from {contract}').replace('{contract}', renewalSource.contract_number)}
          </Alert>
        )}
        {isRenewal && savedRenewalFee > 0 && (
          <Alert severity='success'>
            {(h.renewalPriceApplied || 'The previous Extend Fee of {amount} {currency} has been applied as this renewal draft\'s price. Set a new Extend Fee only for the following renewal.')
              .replace('{amount}', savedRenewalFee.toFixed(2))
              .replace('{currency}', renewalSource.currency || '')}
          </Alert>
        )}
        <Section title={h.clientAgreement}>
          <div className='grid grid-cols-12 gap-4'>
            <Controller
              name='client_id'
              control={control}
              render={({ field }) => (
                <SearchableSelect
                  required
                  className='col-span-12 md:col-span-4'
                  label={h.selectClient}
                  options={formOptions.clients}
                  value={field.value || ''}
                  onChange={field.onChange}
                  disabled={isRenewal}
                  getOptionLabel={item => item.company_name}
                  error={Boolean(errors.client_id)}
                  helperText={errors.client_id?.message}
                />
              )}
            />
            {text('title', h.contractTitle, { required: true, className: 'col-span-12 md:col-span-4' })}
            {select(
              'contract_type_id',
              h.agreementType,
              formOptions.options.CONTRACT_TYPE_CUSTOMER || formOptions.options.CONTRACT_TYPES || [],
              { className: 'col-span-12 md:col-span-4' }
            )}
            {select('template_id', h.template, formOptions.templates || [], { className: 'col-span-12 md:col-span-6' })}
            <Controller
              name='legal_clause_ids'
              control={control}
              render={({ field }) => (
                <SearchableSelect
                  multiple
                  className='col-span-12 md:col-span-6'
                  label={h.clauses}
                  options={formOptions.clauses || []}
                  value={field.value || []}
                  onChange={field.onChange}
                  getOptionLabel={item => item.label}
                />
              )}
            />
          </div>
        </Section>

        <Section title={h.serviceScope}>
          <div className='flex flex-col gap-5'>
            <Controller
              name='include_hosting'
              control={control}
              render={({ field }) => (
                <FormControlLabel
                  control={
                    <Switch
                      checked={field.value}
                      onChange={event => {
                        field.onChange(event.target.checked)
                        if (event.target.checked && hostingArray.fields.length === 0)
                          hostingArray.append(newHostingItem())
                      }}
                    />
                  }
                  label={h.includeHosting}
                />
              )}
            />
            {includeHosting && (
              <>
                <div className='hidden overflow-x-auto rounded border border-divider md:block'>
                  <table className='w-full min-w-[920px] table-fixed'>
                    <colgroup>
                      <col className='w-[30%]' />
                      <col className='w-[14%]' />
                      <col className='w-[10%]' />
                      <col className='w-[10%]' />
                      <col className='w-[14%]' />
                      <col className='w-[12%]' />
                      <col className='w-[4%]' />
                    </colgroup>
                    <thead className='bg-actionHover text-start text-sm'>
                      <tr>
                        <th className='p-3'>{h.hostingPlan}</th>
                        <th className='p-3'>{h.storageGb}</th>
                        <th className='p-3'>{h.emailAccounts}</th>
                        <th className='p-3'>{h.quantity}</th>
                        <th className='p-3'>{h.unitPrice}</th>
                        <th className='p-3 text-end'>{h.lineTotal}</th>
                        <th />
                      </tr>
                    </thead>
                    <tbody>
                      {hostingArray.fields.map((item, index) => (
                        <tr key={item.id} className='border-bs border-divider'>
                          <td className='p-2'>
                            {select(`hosting_items.${index}.planId`, h.hostingPlan, hostingPlans)}
                          </td>
                          <td className='p-2'>
                            {text(`hosting_items.${index}.storageGb`, h.storageGb, {
                              type: 'number',
                              inputProps: { min: 0 }
                            })}
                          </td>
                          <td className='p-2'>
                            {text(`hosting_items.${index}.emailAccounts`, h.emailAccounts, {
                              type: 'number',
                              inputProps: { min: 0 }
                            })}
                          </td>
                          <td className='p-2'>
                            {text(`hosting_items.${index}.quantity`, h.quantity, {
                              type: 'number',
                              inputProps: { min: 1 }
                            })}
                          </td>
                          <td className='p-2'>
                            {text(`hosting_items.${index}.unitPrice`, h.unitPrice, {
                              type: 'number',
                              inputProps: { min: 0, step: '0.01' }
                            })}
                          </td>
                          <td className='p-3 text-end font-semibold'>
                            {(
                              Number(hostingItems[index]?.quantity || 0) * Number(hostingItems[index]?.unitPrice || 0)
                            ).toFixed(2)}
                          </td>
                          <td>
                            <IconButton color='error' onClick={() => hostingArray.remove(index)}>
                              <i className='tabler-trash' />
                            </IconButton>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  <div className='flex items-center justify-between p-3'>
                    <Button
                      size='small'
                      startIcon={<i className='tabler-plus' />}
                      onClick={() => hostingArray.append(newHostingItem())}
                    >
                      {h.addHosting}
                    </Button>
                    <Typography className='font-semibold'>
                      {h.hostingTotal}: {hostingTotal.toFixed(2)}
                    </Typography>
                  </div>
                </div>
                <div className='rounded border border-divider p-3 md:hidden'>
                  <div className='flex flex-col gap-3'>
                    {hostingArray.fields.map((item, index) => (
                      <div key={item.id} className='rounded border border-divider p-3'>
                        <div className='grid grid-cols-2 gap-3'>
                          <div className='col-span-2'>
                            {select(`hosting_items.${index}.planId`, h.hostingPlan, hostingPlans)}
                          </div>
                          {text(`hosting_items.${index}.storageGb`, h.storageGb, {
                            type: 'number',
                            inputProps: { min: 0 }
                          })}
                          {text(`hosting_items.${index}.emailAccounts`, h.emailAccounts, {
                            type: 'number',
                            inputProps: { min: 0 }
                          })}
                          {text(`hosting_items.${index}.quantity`, h.quantity, {
                            type: 'number',
                            inputProps: { min: 1 }
                          })}
                          {text(`hosting_items.${index}.unitPrice`, h.unitPrice, {
                            type: 'number',
                            inputProps: { min: 0, step: '0.01' }
                          })}
                        </div>
                        <div className='mt-3 flex items-center justify-between'>
                          <Typography variant='body2'>
                            {h.lineTotal}:{' '}
                            <strong>
                              {(
                                Number(hostingItems[index]?.quantity || 0) * Number(hostingItems[index]?.unitPrice || 0)
                              ).toFixed(2)}
                            </strong>
                          </Typography>
                          <IconButton color='error' onClick={() => hostingArray.remove(index)}>
                            <i className='tabler-trash' />
                          </IconButton>
                        </div>
                      </div>
                    ))}
                  </div>
                  <div className='mt-3 flex items-center justify-between'>
                    <Button
                      size='small'
                      startIcon={<i className='tabler-plus' />}
                      onClick={() => hostingArray.append(newHostingItem())}
                    >
                      {h.addHosting}
                    </Button>
                    <Typography className='font-semibold'>
                      {h.hostingTotal}: {hostingTotal.toFixed(2)}
                    </Typography>
                  </div>
                </div>
              </>
            )}
            <Controller
              name='include_domain'
              control={control}
              render={({ field }) => (
                <FormControlLabel
                  control={
                    <Switch
                      checked={field.value}
                      onChange={event => {
                        field.onChange(event.target.checked)
                        if (event.target.checked && domainArray.fields.length === 0) domainArray.append(newDomainItem())
                      }}
                    />
                  }
                  label={h.includeDomain}
                />
              )}
            />
            {includeDomain && (
              <>
                <div className='hidden overflow-x-auto rounded border border-divider md:block'>
                  <table className='w-full min-w-[800px] table-fixed'>
                    <colgroup>
                      <col className='w-[32%]' />
                      <col className='w-[16%]' />
                      <col className='w-[12%]' />
                      <col className='w-[18%]' />
                      <col className='w-[10%]' />
                      <col className='w-[4%]' />
                    </colgroup>
                    <thead className='bg-actionHover text-start text-sm'>
                      <tr>
                        <th className='p-3'>{h.domainName}</th>
                        <th className='p-3'>{h.tld}</th>
                        <th className='p-3'>{h.quantity}</th>
                        <th className='p-3'>{h.unitPrice}</th>
                        <th className='p-3 text-end'>{h.lineTotal}</th>
                        <th />
                      </tr>
                    </thead>
                    <tbody>
                      {domainArray.fields.map((item, index) => (
                        <tr key={item.id} className='border-bs border-divider'>
                          <td className='p-2'>{text(`domain_items.${index}.domainName`, h.domainName)}</td>
                          <td className='p-2'>
                            {select(`domain_items.${index}.tld`, h.tld, domainTlds, {
                              getOptionValue: item => item.value
                            })}
                          </td>
                          <td className='p-2'>
                            {text(`domain_items.${index}.quantity`, h.quantity, {
                              type: 'number',
                              inputProps: { min: 1 }
                            })}
                          </td>
                          <td className='p-2'>
                            {text(`domain_items.${index}.unitPrice`, h.unitPrice, {
                              type: 'number',
                              inputProps: { min: 0, step: '0.01' }
                            })}
                          </td>
                          <td className='p-3 text-end font-semibold'>
                            {(
                              Number(domainItems[index]?.quantity || 0) * Number(domainItems[index]?.unitPrice || 0)
                            ).toFixed(2)}
                          </td>
                          <td>
                            <IconButton color='error' onClick={() => domainArray.remove(index)}>
                              <i className='tabler-trash' />
                            </IconButton>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  <div className='flex items-center justify-between p-3'>
                    <Button
                      size='small'
                      startIcon={<i className='tabler-plus' />}
                      onClick={() => domainArray.append(newDomainItem())}
                    >
                      {h.addDomain}
                    </Button>
                    <Typography className='font-semibold'>
                      {h.domainTotal}: {domainTotal.toFixed(2)}
                    </Typography>
                  </div>
                </div>
                <div className='rounded border border-divider p-3 md:hidden'>
                  <div className='flex flex-col gap-3'>
                    {domainArray.fields.map((item, index) => (
                      <div key={item.id} className='rounded border border-divider p-3'>
                        <div className='grid grid-cols-2 gap-3'>
                          <div className='col-span-2'>{text(`domain_items.${index}.domainName`, h.domainName)}</div>
                          {select(`domain_items.${index}.tld`, h.tld, domainTlds, {
                            getOptionValue: item => item.value
                          })}
                          {text(`domain_items.${index}.quantity`, h.quantity, {
                            type: 'number',
                            inputProps: { min: 1 }
                          })}
                          <div className='col-span-2'>
                            {text(`domain_items.${index}.unitPrice`, h.unitPrice, {
                              type: 'number',
                              inputProps: { min: 0, step: '0.01' }
                            })}
                          </div>
                        </div>
                        <div className='mt-3 flex items-center justify-between'>
                          <Typography variant='body2'>
                            {h.lineTotal}:{' '}
                            <strong>
                              {(
                                Number(domainItems[index]?.quantity || 0) * Number(domainItems[index]?.unitPrice || 0)
                              ).toFixed(2)}
                            </strong>
                          </Typography>
                          <IconButton color='error' onClick={() => domainArray.remove(index)}>
                            <i className='tabler-trash' />
                          </IconButton>
                        </div>
                      </div>
                    ))}
                  </div>
                  <div className='mt-3 flex items-center justify-between'>
                    <Button
                      size='small'
                      startIcon={<i className='tabler-plus' />}
                      onClick={() => domainArray.append(newDomainItem())}
                    >
                      {h.addDomain}
                    </Button>
                    <Typography className='font-semibold'>
                      {h.domainTotal}: {domainTotal.toFixed(2)}
                    </Typography>
                  </div>
                </div>
              </>
            )}
            <div className='self-end rounded border border-primary/30 bg-primaryLighter p-4 text-end md:min-w-[300px]'>
              <Typography color='text.secondary'>{h.contractTotal}</Typography>
              <Typography variant='h5' color='primary'>
                {grandTotal.toFixed(2)}
              </Typography>
            </div>
          </div>
        </Section>

        <Section title={h.termFinancials}>
          <div className='grid grid-cols-12 gap-4 [&>*]:col-span-12 md:[&>:not(:last-child)]:col-span-4'>
            <Controller
              name='start_date'
              control={control}
              render={({ field }) => (
                <CustomDatePicker
                  required
                  locale={locale}
                  label={h.startDate}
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
                  label={h.renewalTerm}
                  {...field}
                  onChange={event => {
                    field.onChange(event)
                    setValue('end_date_mode', 'AUTO')

                    const endDate = calculateContractEndDate(
                      startDate,
                      durations.find(item => item.id === event.target.value)
                    )

                    if (endDate)
                      setValue('end_date', toDateInputValue(endDate), { shouldDirty: true, shouldValidate: true })
                  }}
                >
                  <MenuItem value=''>{h.selectTerm}</MenuItem>
                  {durations.map(item => (
                    <MenuItem key={item.id} value={item.id}>
                      {formatContractDuration(item, item.label, locale)}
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
                  label={h.endDate}
                  {...field}
                  minDate={startDate}
                  onChange={value => {
                    field.onChange(value)
                    setValue('end_date_mode', 'MANUAL')
                  }}
                  error={Boolean(errors.end_date)}
                  helperText={
                    endDateMode === 'MANUAL' ? h.manualOverride : errors.end_date?.message || h.calculatedEndDate
                  }
                />
              )}
            />
            <Controller
              name='currency'
              control={control}
              render={({ field }) => (
                <CustomTextField select required label={h.currency} {...field}>
                  {['AFN', 'USD'].map(item => (
                    <MenuItem key={item} value={item}>
                      {item}
                    </MenuItem>
                  ))}
                </CustomTextField>
              )}
            />
            {text('exchange_rate', h.exchangeRate, {
              required: true,
              type: 'number',
              disabled: currency === 'AFN',
              inputProps: { min: 0, step: '0.0001' }
            })}
            {text('extend_fee', h.extendFee, { type: 'number', inputProps: { min: 0, step: '0.01' } })}
            <div className='md:!col-span-12'>{text('note', h.note, { multiline: true, minRows: 3 })}</div>
          </div>
        </Section>
        <div className='form-surface-actions -mx-5 -mb-5 mt-auto flex justify-end gap-3 px-5 pt-5'>
          <Button variant='tonal' color='secondary' onClick={onClose} disabled={isSubmitting}>
            {h.cancel}
          </Button>
          <Button type='submit' variant='contained' disabled={isSubmitting || !serviceType || grandTotal <= 0}>
            <LoadingButtonContent loading={isSubmitting} loadingLabel={h.saving}>
              {h.save}
            </LoadingButtonContent>
          </Button>
        </div>
      </form>
    </FormModal>
  )
}

export default HostingContractDrawer
