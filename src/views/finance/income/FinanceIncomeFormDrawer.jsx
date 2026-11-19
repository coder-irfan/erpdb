'use client'

import { useEffect, useMemo } from 'react'

import { valibotResolver } from '@hookform/resolvers/valibot'
import Button from '@mui/material/Button'
import Alert from '@mui/material/Alert'
import Card from '@mui/material/Card'
import CardContent from '@mui/material/CardContent'
import Chip from '@mui/material/Chip'
import IconButton from '@mui/material/IconButton'
import MenuItem from '@mui/material/MenuItem'
import Typography from '@mui/material/Typography'
import { Controller, useForm, useWatch } from 'react-hook-form'
import { toast } from 'sonner'

import CustomTextField from '@core/components/mui/TextField'
import { createFinanceIncome, updateFinanceIncome } from '@/actions/financeIncome'
import LoadingButtonContent from '@/components/LoadingButtonContent'
import CustomDatePicker from '@/components/inputs/CustomDatePicker'
import FormModal from '@/components/dialogs/FormModal'
import FormSectionCards, { FormSectionTitle } from '@/components/forms/FormSectionCards'
import SearchableSelect from '@/components/ui/SearchableSelect'
import { createFinanceIncomeSchema } from '@/schemas/financeIncome'
import { toDateInputValue } from '@/utils/contractDuration'
import { convertToBaseCurrency, formatCurrency, toFiniteNumber } from '@/utils/formatCurrency'

const editablePaymentDetails = value => {
  if (typeof value !== 'string') return value || ''

  try {
    const parsed = JSON.parse(value)

    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) return parsed.details || parsed.notes || ''
  } catch {
    // Payment details entered as plain text should remain unchanged.
  }

  return value
}

const defaultIncomeType = options =>
  options.incomeTypes.find(option => option.is_default)?.id || options.incomeTypes[0]?.id || ''

const emptyValues = options => ({
  name: '',
  client_id: '',
  project_id: '',
  contract_id: '',
  invoice_id: '',
  income_type_id: defaultIncomeType(options),
  total_amount: '',
  paid_amount: '0',
  currency: options.baseCurrency || 'AFN',
  exchange_rate: String(options.exchangeRate || '65'),
  received_by_id: options.currentStaffId || '',
  payment_method_id: options.paymentMethods[0]?.id || '',
  payment_date: toDateInputValue(new Date()),
  notes: '',
  pay_details: '',
  remind_date: ''
})

const STATUS_COLORS = { PAID: 'success', PARTIAL: 'warning', PENDING: 'error' }

const FinanceIncomeFormDrawer = ({ open, income, options, locale, dictionary, onClose, onSaved }) => {
  const {
    control,
    handleSubmit,
    reset,
    clearErrors,
    setError,
    setValue,
    formState: { errors, isSubmitting }
  } = useForm({
    resolver: valibotResolver(createFinanceIncomeSchema(dictionary.validation)),
    defaultValues: emptyValues(options)
  })

  const projectId = useWatch({ control, name: 'project_id' })
  const contractId = useWatch({ control, name: 'contract_id' })
  const invoiceId = useWatch({ control, name: 'invoice_id' })
  const totalAmount = useWatch({ control, name: 'total_amount' })
  const paidAmount = useWatch({ control, name: 'paid_amount' })
  const currency = useWatch({ control, name: 'currency' })
  const exchangeRate = useWatch({ control, name: 'exchange_rate' })
  const total = toFiniteNumber(totalAmount)
  const paid = toFiniteNumber(paidAmount)
  const remaining = Math.max(0, total - paid)
  const paidExceedsTotal = paid - total > 0.005
  const derivedStatus = invoiceId && paid > 0 ? 'PAID' : total > 0 && paid >= total ? 'PAID' : paid > 0 ? 'PARTIAL' : 'PENDING'

  // Client, contract, and project are optional allocation fields for direct
  // income too. Selecting an invoice fills and locks them to that invoice.
  const isClientIncome = true

  const baseAmount = useMemo(
    () => convertToBaseCurrency(total, currency, exchangeRate, options.baseCurrency),
    [currency, exchangeRate, options.baseCurrency, total]
  )

  const totalUsd =
    currency === 'USD' ? total : toFiniteNumber(exchangeRate) > 0 ? total / toFiniteNumber(exchangeRate) : 0

  const projects = options.projects
  const contracts = options.contracts
  const invoices = options.invoices

  useEffect(() => {
    if (!open) return

    reset(
      income
        ? {
            name: income.name || '',
            client_id: income.client_id || '',
            project_id: income.project_id || '',
            contract_id: income.contract_id || '',
            invoice_id: income.invoice_id || '',
            income_type_id: income.income_type_id || defaultIncomeType(options),
            total_amount: String(income.total_amount || ''),
            paid_amount: String(income.paid_amount || '0'),
            currency: income.currency || options.baseCurrency || 'AFN',
            exchange_rate: String(income.exchange_rate || options.exchangeRate || '65'),
            received_by_id: income.received_by_id || '',
            payment_method_id: income.payment_method_id || options.paymentMethods[0]?.id || '',
            payment_date: toDateInputValue(income.payment_date || income.created_at),
            notes: income.notes || '',
            pay_details: editablePaymentDetails(income.pay_details),
            remind_date: toDateInputValue(income.remind_date)
          }
        : emptyValues(options)
    )
  }, [income, open, options, reset])

  const submit = async values => {
    if (paidExceedsTotal) {
      setError('paid_amount', { type: 'validate', message: dictionary.validation.paidExceedsTotal })
      toast.error(dictionary.validation.paidExceedsTotal)

      return
    }

    const result = income
      ? await updateFinanceIncome(income.id, { ...values, locale })
      : await createFinanceIncome({ ...values, locale })

    if (!result.success) return toast.error(result.error || dictionary.messages.operationFailed)

    toast.success(result.message)
    onClose()
    await onSaved()
  }

  const requiredFields = new Set([
    'name',
    'income_type_id',
    'total_amount',
    'paid_amount',
    'currency',
    'exchange_rate',
    'payment_date'
  ])

  const field = (name, label, props = {}) => {
    const FieldComponent = props.type === 'date' ? CustomDatePicker : CustomTextField
    const resolvedProps = props.type === 'date' ? { ...props, type: undefined, locale } : props

    const errorMessage =
      errors[name]?.message || (name === 'paid_amount' && paidExceedsTotal ? dictionary.validation.paidExceedsTotal : undefined)

    return (
      <Controller
        name={name}
        control={control}
        render={({ field: controllerField }) => (
          <FieldComponent
            {...controllerField}
            {...resolvedProps}
            required={requiredFields.has(name)}
            value={controllerField.value ?? ''}
            label={label}
            error={Boolean(errorMessage)}
            helperText={errorMessage}
          />
        )}
      />
    )
  }

  const relationField = (name, label, items, getLabel, onSelected, getDisabled, disabled = false) => (
    <Controller
      name={name}
      control={control}
      render={({ field: controllerField }) => (
        <SearchableSelect
          disabled={disabled}
          error={Boolean(errors[name])}
          getOptionDisabled={getDisabled}
          getOptionLabel={getLabel}
          helperText={errors[name]?.message}
          label={label}
          options={items}
          required={requiredFields.has(name)}
          value={controllerField.value || ''}
          onChange={(selectedId, selected) => {
            controllerField.onChange(selectedId)
            onSelected?.(selected)
          }}
        />
      )}
    />
  )

  return (
    <FormModal size='4xl' open={open} onClose={isSubmitting ? undefined : onClose}>
      <div className='form-surface-header flex items-start justify-between gap-4 border-be border-divider p-5'>
        <div>
          <Typography variant='h5'>{income ? dictionary.form.editTitle : dictionary.form.addTitle}</Typography>
          <Typography color='text.secondary'>{dictionary.form.description}</Typography>
        </div>
        <IconButton onClick={onClose} disabled={isSubmitting} aria-label={dictionary.actions.close}>
          <i className='tabler-x' />
        </IconButton>
      </div>
      <form
        className='form-surface-scroll flex flex-1 flex-col gap-5 p-5'
        onSubmit={handleSubmit(submit, () => toast.error(dictionary.messages.formInvalid))}
        noValidate
      >
        {Object.keys(errors).length > 0 && <Alert severity='error'>{dictionary.messages.formInvalid}</Alert>}
        <FormSectionCards
          labels={[dictionary.tabs.general, dictionary.tabs.source]}
        >
          <FormSectionTitle>{dictionary.tabs.general}</FormSectionTitle>
          <div className='col-span-12 grid grid-cols-12 gap-4 [&>*]:col-span-12 md:[&>*]:col-span-4'>
            {field('name', dictionary.fields.name)}
            {relationField(
              'invoice_id',
              dictionary.fields.invoice,
              invoices,
              item => item.invoice_number,
              value => {
                if (!value) {
                  setValue('client_id', '', { shouldDirty: true, shouldValidate: true })
                  setValue('contract_id', '', { shouldDirty: true, shouldValidate: true })
                  setValue('project_id', '', { shouldDirty: true, shouldValidate: true })
                  setValue('total_amount', '', { shouldDirty: true, shouldValidate: true })
                  setValue('paid_amount', '0', { shouldDirty: true, shouldValidate: true })
                  setValue('currency', options.baseCurrency || 'AFN', { shouldDirty: true, shouldValidate: true })
                  setValue('exchange_rate', String(options.exchangeRate || '65'), {
                    shouldDirty: true,
                    shouldValidate: true
                  })
                  clearErrors(['client_id', 'contract_id', 'project_id', 'invoice_id'])

                  return
                }

                setValue('client_id', value.client_id || '', { shouldDirty: true, shouldValidate: true })
                setValue('contract_id', value.contract_id || '', { shouldDirty: true, shouldValidate: true })
                setValue('project_id', value.project_id || '', { shouldDirty: true, shouldValidate: true })
                clearErrors(['client_id', 'contract_id', 'project_id', 'invoice_id'])
                const outstanding = Number(value.remaining_balance) > 0 ? value.remaining_balance : value.amount

                setValue('total_amount', String(outstanding || ''), { shouldDirty: true, shouldValidate: true })
                setValue('paid_amount', '0', { shouldDirty: true, shouldValidate: true })
                setValue('currency', value.currency || options.baseCurrency || 'AFN', {
                  shouldDirty: true,
                  shouldValidate: true
                })
                setValue('exchange_rate', String(value.exchange_rate || options.exchangeRate || '65'), {
                  shouldDirty: true,
                  shouldValidate: true
                })
              },
              item => item.id !== income?.invoice_id && Number(item.remaining_balance) <= 0.005
            )}
            {isClientIncome &&
              relationField(
                'project_id',
                dictionary.fields.project,
                projects,
                item => `${item.project_code} · ${item.title}`,
                value => {
                  if (value) {
                    setValue('client_id', value.client_id, { shouldDirty: true, shouldValidate: true })
                  } else if (!contractId) {
                    setValue('client_id', '', { shouldDirty: true, shouldValidate: true })
                  }
                },
                undefined,
                Boolean(invoiceId)
              )}
          </div>
          <div className='grid grid-cols-12 gap-4 [&>*]:col-span-12 md:[&>*]:col-span-4'>
            {isClientIncome &&
              relationField(
                'contract_id',
                dictionary.fields.contract,
                contracts,
                item => `${item.contract_number} · ${item.title}`,
                value => {
                  if (value) {
                    setValue('client_id', value.client_id, { shouldDirty: true, shouldValidate: true })
                  } else if (!projectId) {
                    setValue('client_id', '', { shouldDirty: true, shouldValidate: true })
                  }
                },
                undefined,
                Boolean(invoiceId)
              )}
            {isClientIncome &&
              relationField(
                'client_id',
                dictionary.fields.client,
                options.clients,
                item => item.company_name,
                value => {
                  if (!value) {
                    setValue('project_id', '', { shouldDirty: true, shouldValidate: true })
                    setValue('contract_id', '', { shouldDirty: true, shouldValidate: true })
                    setValue('invoice_id', '', { shouldDirty: true, shouldValidate: true })

                    return
                  }

                  const selectedProject = options.projects.find(item => item.id === projectId)
                  const selectedContract = options.contracts.find(item => item.id === contractId)
                  const selectedInvoice = options.invoices.find(item => item.id === invoiceId)

                  if (selectedProject && selectedProject.client_id !== value.id) setValue('project_id', '')
                  if (selectedContract && selectedContract.client_id !== value.id) setValue('contract_id', '')
                  if (selectedInvoice && selectedInvoice.client_id !== value.id) setValue('invoice_id', '')
                },
                undefined,
                Boolean(invoiceId)
              )}
            <Controller
              name='income_type_id'
              control={control}
              render={({ field: controllerField }) => (
                <SearchableSelect
                  error={Boolean(errors.income_type_id)}
                  getOptionLabel={item => item.label}
                  helperText={errors.income_type_id?.message}
                  label={dictionary.fields.incomeType}
                  options={options.incomeTypes}
                  required
                  value={controllerField.value || ''}
                  onChange={value => {
                    controllerField.onChange(value)
                    clearErrors('invoice_id')
                  }}
                />
              )}
            />
          </div>
          <div className='grid grid-cols-12 gap-4 [&>*]:col-span-12 md:[&>*]:col-span-4'>
            {relationField(
              'received_by_id',
              dictionary.fields.receivedBy,
              options.staff,
              item => `${item.full_name} · ${item.position}`
            )}
            {relationField(
              'payment_method_id',
              dictionary.fields.paymentMethod,
              options.paymentMethods,
              item => item.label
            )}
            {field('payment_date', dictionary.fields.paymentDate, {
              type: 'date',
              slotProps: { inputLabel: { shrink: true } }
            })}
          </div>
          {field('pay_details', dictionary.fields.paymentDetails, {
            multiline: true,
            minRows: 3,
            className: 'col-span-12'
          })}

          <FormSectionTitle>{dictionary.tabs.source}</FormSectionTitle>
          <div className='grid grid-cols-12 gap-4 [&>*]:col-span-12 md:[&>*]:col-span-3'>
            {field('total_amount', dictionary.fields.totalAmount, {
              type: 'number',
              inputProps: { min: 0, step: '0.01', readOnly: Boolean(invoiceId) }
            })}
            {field('paid_amount', dictionary.fields.paidAmount, {
              type: 'number',
              inputProps: { min: 0, step: '0.01' }
            })}
            <Controller
              name='currency'
              control={control}
              render={({ field: controllerField }) => (
                <CustomTextField
                  {...controllerField}
                  select
                  disabled={Boolean(invoiceId)}
                  value={controllerField.value || options.baseCurrency || 'AFN'}
                  label={dictionary.fields.currency}
                  required
                  error={Boolean(errors.currency)}
                  helperText={errors.currency?.message}
                >
                  <MenuItem value='AFN'>AFN</MenuItem>
                  <MenuItem value='USD'>USD</MenuItem>
                </CustomTextField>
              )}
            />
            {field('exchange_rate', dictionary.fields.exchangeRate, {
              type: 'number',
              inputProps: { min: 0, step: '0.0001', readOnly: Boolean(invoiceId) }
            })}
          </div>

          <Card variant='outlined'>
            <CardContent>
              <div className='mb-3 flex items-center justify-between gap-3'>
                <Typography variant='h6'>{dictionary.form.paymentPreview}</Typography>
                <Chip
                  size='small'
                  variant='tonal'
                  color={STATUS_COLORS[derivedStatus]}
                  label={dictionary.status[derivedStatus]}
                />
              </div>
              <div className='grid grid-cols-12 gap-4 [&>*]:col-span-12 sm:[&>*]:col-span-6 md:[&>*]:col-span-3'>
                <div>
                  <Typography variant='caption' color='text.secondary'>
                    {dictionary.fields.remainingAmount}
                  </Typography>
                  <Typography className='font-semibold'>{formatCurrency(remaining, locale, currency)}</Typography>
                </div>
                <div>
                  <Typography variant='caption' color='text.secondary'>
                    {dictionary.form.basePreview.replace('{currency}', options.baseCurrency)}
                  </Typography>
                  <Typography className='font-semibold text-success'>
                    {formatCurrency(baseAmount, locale, options.baseCurrency)}
                  </Typography>
                </div>
                <div>
                  <Typography variant='caption' color='text.secondary'>
                    {dictionary.form.usdPreview}
                  </Typography>
                  <Typography className='font-semibold'>{formatCurrency(totalUsd, locale, 'USD')}</Typography>
                </div>
                <div>
                  <Typography variant='caption' color='text.secondary'>
                    {dictionary.form.derivedStatus}
                  </Typography>
                  <Typography className='font-semibold'>{dictionary.status[derivedStatus]}</Typography>
                </div>
              </div>
            </CardContent>
          </Card>

          {remaining > 0.005 &&
            field('remind_date', dictionary.fields.reminderDate, {
              type: 'date',
              slotProps: { inputLabel: { shrink: true } }
            })}
          {field('notes', dictionary.fields.notes, {
            multiline: true,
            minRows: 2
          })}
        </FormSectionCards>
        <div className='form-surface-actions -mx-5 -mb-5 mt-auto flex justify-end gap-3 px-5 pt-5'>
          <Button variant='tonal' color='secondary' onClick={onClose} disabled={isSubmitting}>
            {dictionary.actions.cancel}
          </Button>
          <Button type='submit' variant='contained' disabled={isSubmitting}>
            <LoadingButtonContent loading={isSubmitting} loadingLabel={dictionary.actions.saving}>
              {income ? dictionary.actions.save : dictionary.actions.create}
            </LoadingButtonContent>
          </Button>
        </div>
      </form>
    </FormModal>
  )
}

export default FinanceIncomeFormDrawer
