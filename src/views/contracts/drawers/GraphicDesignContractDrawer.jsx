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
import ConfirmationDeleteModal from '@/components/dialogs/ConfirmationDeleteModal'
import FormModal from '@/components/dialogs/FormModal'
import CustomDatePicker from '@/components/inputs/CustomDatePicker'
import LoadingButtonContent from '@/components/LoadingButtonContent'
import SearchableSelect from '@/components/ui/SearchableSelect'
import { getSharedDictionary } from '@/data/dictionaries/shared'
import { createContractSchema } from '@/schemas/contracts'
import { calculateContractEndDate, formatContractDuration, toDateInputValue } from '@/utils/contractDuration'
import {
  DESIGN_TOOL_COLORS,
  DESIGN_TOOL_ICONS,
  DESIGN_TOOLS,
  parseGraphicDesignContractMetadata,
  serializeGraphicDesignContractMetadata
} from '@/utils/graphicDesignContractMetadata'

const firstOption = options => options.find(item => item.is_default)?.id || options[0]?.id || ''
const draftStatusId = options => options.find(item => item.value === 'DRAFT')?.id || firstOption(options)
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
  currency: options.baseCurrency || 'AFN',
  exchange_rate: String(options.exchangeRate || '65'),
  status_id: draftStatusId(options.options.CONTRACT_STATUS || []),
  design_items: [newDesignItem()],
  design_tools: [],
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
  const unsavedChanges = getSharedDictionary(locale).unsavedChanges
  const [discardConfirmationOpen, setDiscardConfirmationOpen] = useState(false)

  const baseResolver = useMemo(
    () => valibotResolver(createContractSchema(dictionary.validation)),
    [dictionary.validation]
  )

  const {
    control,
    handleSubmit,
    reset,
    setValue,
    formState: { errors, isDirty, isSubmitting }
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

  const durations = useMemo(() => formOptions.options.CONTRACT_DURATION || [], [formOptions.options.CONTRACT_DURATION])

  const deliverables = formOptions.options.GRAPHIC_DESIGN_DELIVERABLE || []
  const serviceType = formOptions.serviceTypes?.find(option => option.value === 'GRAPHIC_DESIGN')

  const requestClose = () => {
    if (isSubmitting) return
    if (isDirty) return setDiscardConfirmationOpen(true)

    onClose()
  }

  const discardChanges = () => {
    setDiscardConfirmationOpen(false)
    reset(emptyValues(formOptions))
    onClose()
  }

  const itemsTotal = designItems.reduce(
    (total, item) => total + Number(item.quantity || 0) * Number(item.unitPrice || 0),
    0
  )

  useEffect(() => {
    if (!open) return

    const metadata = parseGraphicDesignContractMetadata(contract?.service_metadata)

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
    if (endDateMode !== 'AUTO' || !startDate || !durationId) return

    const calculated = calculateContractEndDate(
      startDate,
      durations.find(option => option.id === durationId)
    )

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

    const payload = {
      ...values,
      status_id: contract?.status_id || draftStatusId(formOptions.options.CONTRACT_STATUS || []),
      service_type_id: serviceType.id,
      service_metadata: metadata,
      locale
    }

    ;['design_items', 'design_tools', 'extend_fee', 'note', 'end_date_mode', 'total_amount'].forEach(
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

  const AgreementFields = () => (
    <div className='col-span-12 grid grid-cols-1 gap-4 md:grid-cols-3'>
      {select(
        'contract_type_id',
        g.agreementType,
        formOptions.options.CONTRACT_TYPE_CUSTOMER || formOptions.options.CONTRACT_TYPES || []
      )}
      {select('template_id', g.template, formOptions.templates || [])}
      <Controller
        name='legal_clause_ids'
        control={control}
        render={({ field }) => (
          <SearchableSelect
            multiple
            label={g.clauses}
            options={formOptions.clauses || []}
            value={field.value || []}
            onChange={field.onChange}
            getOptionLabel={item => item.label}
          />
        )}
      />
    </div>
  )

  const CommercialFields = () => (
    <>
      <Controller
        name='currency'
        control={control}
        render={({ field }) => (
          <CustomTextField select required className='col-span-12 md:col-span-4' label={g.currency} {...field}>
            {['AFN', 'USD'].map(item => (
              <MenuItem key={item} value={item}>
                {item}
              </MenuItem>
            ))}
          </CustomTextField>
        )}
      />
      {text('exchange_rate', g.exchangeRate, {
        required: true,
        type: 'number',
        inputProps: { min: 0, step: '0.0001' },
        className: 'col-span-12 md:col-span-6'
      })}
      {text('extend_fee', g.extendFee, {
        type: 'number',
        inputProps: { min: 0, step: '0.01' },
        className: 'col-span-12 md:col-span-6'
      })}
    </>
  )

  return (
    <>
      <FormModal
        size='4xl'
        open={open}
        onClose={isSubmitting ? undefined : requestClose}
        slotProps={{ root: { 'data-local-unsaved-guard': 'true' } }}
      >
        <div className='form-surface-header flex items-start justify-between border-be border-divider p-5'>
          <div>
            <Typography variant='h5'>{contract ? g.editTitle : g.newTitle}</Typography>
            <Typography color='text.secondary'>{g.description}</Typography>
          </div>
          <IconButton onClick={requestClose} disabled={isSubmitting}>
            <i className='tabler-x' />
          </IconButton>
        </div>
        <form className='form-surface-scroll flex flex-1 flex-col gap-5 p-5' onSubmit={handleSubmit(submit)} noValidate>
          <Section title={g.clientAgreement}>
            <div className='grid grid-cols-12 gap-4'>
              <Controller
                name='client_id'
                control={control}
                render={({ field }) => (
                  <SearchableSelect
                    required
                    className='col-span-12 md:col-span-4'
                    label={g.selectClient}
                    options={formOptions.clients}
                    value={field.value || ''}
                    onChange={field.onChange}
                    getOptionLabel={item => item.company_name}
                    error={Boolean(errors.client_id)}
                    helperText={errors.client_id?.message}
                  />
                )}
              />
              {text('title', g.contractTitle, { required: true, className: 'col-span-12 md:col-span-4' })}
              <CommercialFields />
            </div>
          </Section>
          <Section title={g.deliverablesSection}>
            <div className='rounded border border-divider'>
              <table className='hidden w-full table-fixed md:table'>
                <colgroup>
                  <col className='w-[46%]' />
                  <col className='w-[14%]' />
                  <col className='w-[20%]' />
                  <col className='w-[14%]' />
                  <col className='w-[6%]' />
                </colgroup>
                <thead className='bg-actionHover text-start text-sm'>
                  <tr>
                    <th className='p-3'>{g.deliverable}</th>
                    <th className='p-3'>{g.quantity}</th>
                    <th className='p-3'>{g.unitPrice}</th>
                    <th className='p-3 text-end'>{g.subtotal}</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {itemsArray.fields.map((item, index) => (
                    <tr key={item.id} className='border-bs border-divider'>
                      <td className='p-2'>
                        {select(`design_items.${index}.deliverableId`, g.deliverable, deliverables)}
                      </td>
                      <td className='p-2'>
                        {text(`design_items.${index}.quantity`, g.quantity, {
                          type: 'number',
                          inputProps: { min: 1, step: 1 }
                        })}
                      </td>
                      <td className='p-2'>
                        {text(`design_items.${index}.unitPrice`, g.unitPrice, {
                          type: 'number',
                          inputProps: { min: 0, step: '0.01' }
                        })}
                      </td>
                      <td className='p-3 text-end font-semibold'>
                        {(
                          Number(designItems[index]?.quantity || 0) * Number(designItems[index]?.unitPrice || 0)
                        ).toFixed(2)}
                      </td>
                      <td>
                        <IconButton
                          color='error'
                          onClick={() => itemsArray.remove(index)}
                          aria-label={g.removeDeliverable}
                        >
                          <i className='tabler-trash' />
                        </IconButton>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <div className='flex flex-col gap-3 p-3 md:hidden'>
                {itemsArray.fields.map((item, index) => (
                  <div key={item.id} className='rounded border border-divider p-3'>
                    <div className='grid grid-cols-2 gap-3'>
                      <div className='col-span-2'>
                        {select(`design_items.${index}.deliverableId`, g.deliverable, deliverables)}
                      </div>
                      {text(`design_items.${index}.quantity`, g.quantity, {
                        type: 'number',
                        inputProps: { min: 1, step: 1 }
                      })}
                      {text(`design_items.${index}.unitPrice`, g.unitPrice, {
                        type: 'number',
                        inputProps: { min: 0, step: '0.01' }
                      })}
                    </div>
                    <div className='mt-3 flex items-center justify-between'>
                      <Typography variant='body2'>
                        {g.subtotal}:{' '}
                        <strong>
                          {(
                            Number(designItems[index]?.quantity || 0) * Number(designItems[index]?.unitPrice || 0)
                          ).toFixed(2)}
                        </strong>
                      </Typography>
                      <IconButton
                        color='error'
                        onClick={() => itemsArray.remove(index)}
                        aria-label={g.removeDeliverable}
                      >
                        <i className='tabler-trash' />
                      </IconButton>
                    </div>
                  </div>
                ))}
              </div>
              <div className='flex items-center justify-between p-3'>
                <Button
                  size='small'
                  startIcon={<i className='tabler-plus' />}
                  onClick={() => itemsArray.append(newDesignItem())}
                >
                  {g.addDeliverable}
                </Button>
                <Typography className='font-semibold'>
                  {g.itemsTotal}: {itemsTotal.toFixed(2)}
                </Typography>
              </div>
            </div>
          </Section>
          <Section title={g.toolsSection}>
            <Controller
              name='design_tools'
              control={control}
              render={({ field }) => (
                <SearchableSelect
                  multiple
                  forcePopupIcon
                  label={g.designTools}
                  options={DESIGN_TOOLS}
                  value={field.value || []}
                  onChange={field.onChange}
                  getOptionLabel={item => item}
                  getOptionValue={item => item}
                  getOptionKey={item => item}
                  sx={compactMultiSelectSx}
                  renderOption={({ key, ...props }, item) => (
                    <li {...props} key={`design-tool-${item}`}>
                      <Icon
                        icon={DESIGN_TOOL_ICONS[item] || 'tabler:palette'}
                        className='me-2 size-5 shrink-0 object-contain'
                        style={DESIGN_TOOL_COLORS[item] ? { color: DESIGN_TOOL_COLORS[item] } : undefined}
                      />
                      {item}
                    </li>
                  )}
                  renderTags={(items, getTagProps) =>
                    items.map((item, index) => {
                      const { key, ...tagProps } = getTagProps({ index })

                      return (
                        <Chip
                          {...tagProps}
                          key={`design-tool-${item}`}
                          icon={
                            <Icon
                              icon={DESIGN_TOOL_ICONS[item] || 'tabler:palette'}
                              className='size-4 shrink-0 object-contain'
                              style={DESIGN_TOOL_COLORS[item] ? { color: DESIGN_TOOL_COLORS[item] } : undefined}
                            />
                          }
                          label={item}
                          size='small'
                        />
                      )
                    })
                  }
                />
              )}
            />
          </Section>
          <Section title={g.termFinancials}>
            <div className='grid grid-cols-12 gap-4'>
              <div className='col-span-12 md:col-span-4'>
                <Controller
                  name='start_date'
                  control={control}
                  render={({ field }) => (
                    <CustomDatePicker
                      required
                      locale={locale}
                      label={g.startDate}
                      {...field}
                      error={Boolean(errors.start_date)}
                      helperText={errors.start_date?.message}
                    />
                  )}
                />
              </div>

              <div className='col-span-12 md:col-span-4'>
                <Controller
                  name='contract_duration'
                  control={control}
                  render={({ field }) => (
                    <CustomTextField
                      select
                      required
                      label={g.renewalTerm}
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
                      <MenuItem value=''>{g.selectTerm}</MenuItem>
                      {durations.map(item => (
                        <MenuItem key={item.id} value={item.id}>
                          {formatContractDuration(item, item.label, locale)}
                        </MenuItem>
                      ))}
                    </CustomTextField>
                  )}
                />
              </div>

              <div className='col-span-12 md:col-span-4'>
                <Controller
                  name='end_date'
                  control={control}
                  render={({ field }) => (
                    <CustomDatePicker
                      required
                      locale={locale}
                      label={g.endDate}
                      {...field}
                      minDate={startDate}
                      onChange={value => {
                        field.onChange(value)
                        setValue('end_date_mode', 'MANUAL')
                      }}
                      error={Boolean(errors.end_date)}
                      helperText={
                        endDateMode === 'MANUAL' ? g.manualOverride : errors.end_date?.message || g.calculatedEndDate
                      }
                    />
                  )}
                />
              </div>

              <AgreementFields />

              <div className='col-span-12'>{text('note', g.note, { multiline: true, minRows: 3 })}</div>
            </div>
          </Section>
          <div className='form-surface-actions -mx-5 -mb-5 mt-auto flex justify-end gap-3 px-5 pt-5'>
            <Button variant='tonal' color='secondary' onClick={requestClose} disabled={isSubmitting}>
              {g.cancel}
            </Button>
            <Button type='submit' variant='contained' disabled={isSubmitting || !serviceType || itemsTotal <= 0}>
              <LoadingButtonContent loading={isSubmitting} loadingLabel={g.saving}>
                {g.save}
              </LoadingButtonContent>
            </Button>
          </div>
        </form>
      </FormModal>
      <ConfirmationDeleteModal
        open={discardConfirmationOpen}
        title={unsavedChanges.title}
        description={unsavedChanges.description}
        confirmText={unsavedChanges.discard}
        cancelText={unsavedChanges.keepEditing}
        onConfirm={discardChanges}
        onClose={() => setDiscardConfirmationOpen(false)}
      />
    </>
  )
}

export default GraphicDesignContractDrawer
