'use client'

import { useEffect, useMemo, useState } from 'react'

import { Icon } from '@iconify/react'
import { valibotResolver } from '@hookform/resolvers/valibot'
import Button from '@mui/material/Button'
import Chip from '@mui/material/Chip'
import IconButton from '@mui/material/IconButton'
import MenuItem from '@mui/material/MenuItem'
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
import { calculateContractEndDate, toDateInputValue } from '@/utils/contractDuration'
import {
  DESIGN_TOOL_ICONS,
  DESIGN_TOOLS,
  parseGraphicDesignContractMetadata,
  serializeGraphicDesignContractMetadata
} from '@/utils/graphicDesignContractMetadata'

const firstOption = options => options.find(item => item.is_default)?.id || options[0]?.id || ''
const newDesignItem = () => ({ deliverableId: '', quantity: 1, unitPrice: '' })

const compactMultiSelectSx = {
  '& .MuiAutocomplete-inputRoot': { flexWrap: 'nowrap', overflowX: 'auto', scrollbarWidth: 'none' },
  '& .MuiAutocomplete-inputRoot::-webkit-scrollbar': { display: 'none' },
  '& .MuiAutocomplete-tag': { flexShrink: 0 }
}

const emptyValues = options => ({
  client_id: '',
  title: '',
  contract_type_id: firstOption(options.options.CONTRACT_TYPE_CUSTOMER || options.options.CONTRACT_TYPES || []),
  template_id: firstOption(options.templates || []),
  legal_clause_ids: [],
  contract_duration: '',
  start_date: toDateInputValue(new Date()),
  end_date: '',
  total_amount: '',
  currency: options.baseCurrency || 'AFN',
  exchange_rate: String(options.exchangeRate || '65'),
  status_id: firstOption(options.options.CONTRACT_STATUS || []),
  design_items: [newDesignItem()],
  design_tools: [],
  extend_fee: '',
  note: '',
  end_date_mode: 'AUTO'
})

const Section = ({ title, children }) => (
  <section className='form-section-card'>
    <h4 className='form-section-heading'>{title}</h4>
    <div className='p-4'>{children}</div>
  </section>
)

const GraphicDesignContractDrawer = ({
  open,
  contract,
  formOptions,
  locale,
  dictionary,
  graphicDictionary: g,
  onClose,
  onSaved
}) => {
  const [amountOverridden, setAmountOverridden] = useState(false)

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

  const itemsArray = useFieldArray({ control, name: 'design_items' })
  const designItems = useWatch({ control, name: 'design_items' }) || []
  const startDate = useWatch({ control, name: 'start_date' })
  const durationId = useWatch({ control, name: 'contract_duration' })
  const endDateMode = useWatch({ control, name: 'end_date_mode' })
  const clientId = useWatch({ control, name: 'client_id' })
  const selectedClient = formOptions.clients.find(client => client.id === clientId)

  const durations = useMemo(
    () => formOptions.options.CONTRACT_DURATION || [],
    [formOptions.options.CONTRACT_DURATION]
  )

  const deliverables = formOptions.options.GRAPHIC_DESIGN_DELIVERABLE || []
  const serviceType = formOptions.serviceTypes?.find(option => option.value === 'GRAPHIC_DESIGN')

  const itemsTotal = designItems.reduce(
    (total, item) => total + Number(item.quantity || 0) * Number(item.unitPrice || 0),
    0
  )

  useEffect(() => {
    if (!open) return
    const metadata = parseGraphicDesignContractMetadata(contract?.service_metadata)
    const lineTotal = metadata.designItems.reduce((sum, item) => sum + item.quantity * item.unitPrice, 0)

    setAmountOverridden(Boolean(contract && Math.abs(Number(contract.total_amount) - lineTotal) > 0.005))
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
            design_items: metadata.designItems.length ? metadata.designItems : [newDesignItem()],
            design_tools: metadata.designTools,
            extend_fee: metadata.extendFee,
            note: metadata.note,
            end_date_mode: metadata.endDateMode
          }
        : emptyValues(formOptions)
    )
  }, [contract, formOptions, open, reset])

  useEffect(() => {
    if (!amountOverridden) setValue('total_amount', itemsTotal > 0 ? itemsTotal.toFixed(2) : '', { shouldValidate: true })
  }, [amountOverridden, itemsTotal, setValue])

  useEffect(() => {
    if (endDateMode !== 'AUTO' || !startDate || !durationId) return
    const calculated = calculateContractEndDate(startDate, durations.find(option => option.id === durationId))

    if (calculated) setValue('end_date', toDateInputValue(calculated), { shouldValidate: true })
  }, [durationId, durations, endDateMode, setValue, startDate])

  const submit = async values => {
    if (!serviceType) return toast.error(g.serviceTypeMissing)
    let metadata

    try {
      metadata = serializeGraphicDesignContractMetadata({
        designItems: values.design_items,
        designTools: values.design_tools,
        extendFee: values.extend_fee,
        note: values.note,
        endDateMode: values.end_date_mode
      })
    } catch (error) {
      return toast.error(error.message)
    }

    const payload = { ...values, service_type_id: serviceType.id, service_metadata: metadata, locale }

    ;['design_items', 'design_tools', 'extend_fee', 'note', 'end_date_mode'].forEach(key => delete payload[key])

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
        <div><Typography variant='h5'>{contract ? g.editTitle : g.newTitle}</Typography><Typography color='text.secondary'>{g.description}</Typography></div>
        <IconButton onClick={onClose} disabled={isSubmitting}><i className='tabler-x' /></IconButton>
      </div>
      <form className='form-surface-scroll flex flex-1 flex-col gap-5 p-5' onSubmit={handleSubmit(submit)} noValidate>
        <Section title={g.clientAgreement}>
          <div className='grid grid-cols-12 gap-4 [&>*]:col-span-12 md:[&>*]:col-span-6'>
            <Controller name='client_id' control={control} render={({ field }) => <SearchableSelect required label={g.selectClient} options={formOptions.clients} value={field.value || ''} onChange={field.onChange} getOptionLabel={item => item.company_name} error={Boolean(errors.client_id)} helperText={errors.client_id?.message} />} />
            {text('title', g.contractTitle, { required: true })}
            {selectedClient && <div className='md:!col-span-12 rounded border border-primary/20 bg-primaryLighter p-3'><Typography className='font-semibold'>{selectedClient.company_name}</Typography><Typography variant='body2'>{[selectedClient.primary_contact_name, selectedClient.email, selectedClient.phone].filter(Boolean).join(' · ')}</Typography>{selectedClient.address && <Typography variant='caption'>{selectedClient.address}</Typography>}</div>}
            {select('contract_type_id', g.agreementType, formOptions.options.CONTRACT_TYPE_CUSTOMER || formOptions.options.CONTRACT_TYPES || [])}
            {select('template_id', g.template, formOptions.templates || [])}
            <Controller name='legal_clause_ids' control={control} render={({ field }) => <SearchableSelect multiple label={g.clauses} options={formOptions.clauses || []} value={field.value || []} onChange={field.onChange} getOptionLabel={item => item.label} />} />
          </div>
        </Section>
        <Section title={g.deliverablesSection}>
          <div className='overflow-x-auto rounded border border-divider'>
            <table className='w-full min-w-[760px]'>
              <thead className='bg-actionHover text-start text-sm'><tr><th className='p-3'>{g.deliverable}</th><th className='p-3'>{g.quantity}</th><th className='p-3'>{g.unitPrice}</th><th className='p-3 text-end'>{g.subtotal}</th><th /></tr></thead>
              <tbody>{itemsArray.fields.map((item, index) => <tr key={item.id} className='border-bs border-divider'>
                <td className='p-2'>{select(`design_items.${index}.deliverableId`, g.deliverable, deliverables)}</td>
                <td className='p-2'>{text(`design_items.${index}.quantity`, g.quantity, { type: 'number', inputProps: { min: 1, step: 1 } })}</td>
                <td className='p-2'>{text(`design_items.${index}.unitPrice`, g.unitPrice, { type: 'number', inputProps: { min: 0, step: '0.01' } })}</td>
                <td className='p-3 text-end font-semibold'>{(Number(designItems[index]?.quantity || 0) * Number(designItems[index]?.unitPrice || 0)).toFixed(2)}</td>
                <td><IconButton color='error' onClick={() => itemsArray.remove(index)} aria-label={g.removeDeliverable}><i className='tabler-trash' /></IconButton></td>
              </tr>)}</tbody>
            </table>
            <div className='flex items-center justify-between p-3'><Button size='small' startIcon={<i className='tabler-plus' />} onClick={() => itemsArray.append(newDesignItem())}>{g.addDeliverable}</Button><Typography className='font-semibold'>{g.itemsTotal}: {itemsTotal.toFixed(2)}</Typography></div>
          </div>
        </Section>
        <Section title={g.toolsSection}>
          <Controller name='design_tools' control={control} render={({ field }) => <SearchableSelect multiple forcePopupIcon label={g.designTools} options={DESIGN_TOOLS} value={field.value || []} onChange={field.onChange} getOptionLabel={item => item} getOptionValue={item => item} sx={compactMultiSelectSx} renderOption={(props, item) => <li {...props} key={item}><Icon icon={DESIGN_TOOL_ICONS[item] || 'tabler:palette'} className='me-2 text-lg' />{item}</li>} renderTags={(items, getTagProps) => items.map((item, index) => <Chip {...getTagProps({ index })} key={item} icon={<Icon icon={DESIGN_TOOL_ICONS[item] || 'tabler:palette'} />} label={item} size='small' />)} />} />
        </Section>
        <Section title={g.termFinancials}>
          <div className='grid grid-cols-12 gap-4 [&>*]:col-span-12 md:[&>*]:col-span-4'>
            <Controller name='start_date' control={control} render={({ field }) => <CustomDatePicker required locale={locale} label={g.startDate} {...field} error={Boolean(errors.start_date)} helperText={errors.start_date?.message} />} />
            <Controller name='contract_duration' control={control} render={({ field }) => <CustomTextField select required label={g.renewalTerm} {...field} onChange={event => { field.onChange(event); setValue('end_date_mode', 'AUTO') }}><MenuItem value=''>{g.selectTerm}</MenuItem>{durations.map(item => <MenuItem key={item.id} value={item.id}>{item.label}</MenuItem>)}</CustomTextField>} />
            <Controller name='end_date' control={control} render={({ field }) => <CustomDatePicker required locale={locale} label={g.endDate} {...field} minDate={startDate} onChange={value => { field.onChange(value); setValue('end_date_mode', 'MANUAL') }} error={Boolean(errors.end_date)} helperText={endDateMode === 'MANUAL' ? g.manualOverride : errors.end_date?.message || g.calculatedEndDate} />} />
            <Controller name='total_amount' control={control} render={({ field }) => <CustomTextField {...field} required type='number' label={g.totalAmount} value={field.value ?? ''} onChange={event => { field.onChange(event); setAmountOverridden(true) }} error={Boolean(errors.total_amount)} helperText={amountOverridden ? g.amountOverrideHelp : g.autoCalculatedHelp} inputProps={{ min: 0, step: '0.01' }} />} />
            <Button variant='text' size='small' onClick={() => { setAmountOverridden(false); setValue('total_amount', itemsTotal.toFixed(2), { shouldValidate: true }) }}>{g.useItemsTotal}</Button>
            <Controller name='currency' control={control} render={({ field }) => <CustomTextField select required label={g.currency} {...field}>{['AFN', 'USD'].map(item => <MenuItem key={item} value={item}>{item}</MenuItem>)}</CustomTextField>} />
            {text('exchange_rate', g.exchangeRate, { required: true, type: 'number', inputProps: { min: 0, step: '0.0001' } })}
            {text('extend_fee', g.extendFee, { type: 'number', inputProps: { min: 0, step: '0.01' } })}
            {select('status_id', g.status, formOptions.options.CONTRACT_STATUS || [])}
          </div>
        </Section>
        <Section title={g.notes}>{text('note', g.note, { multiline: true, minRows: 3, className: 'is-full' })}</Section>
        <div className='form-surface-actions -mx-5 -mb-5 mt-auto flex justify-end gap-3 px-5 pt-5'><Button variant='tonal' color='secondary' onClick={onClose} disabled={isSubmitting}>{g.cancel}</Button><Button type='submit' variant='contained' disabled={isSubmitting || !serviceType || itemsTotal <= 0}><LoadingButtonContent loading={isSubmitting} loadingLabel={g.saving}>{g.save}</LoadingButtonContent></Button></div>
      </form>
    </FormModal>
  )
}

export default GraphicDesignContractDrawer
