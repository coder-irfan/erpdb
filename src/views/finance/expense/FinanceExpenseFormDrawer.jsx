'use client'

import { useEffect, useMemo } from 'react'

import { valibotResolver } from '@hookform/resolvers/valibot'
import Button from '@mui/material/Button'
import Card from '@mui/material/Card'
import CardContent from '@mui/material/CardContent'
import IconButton from '@mui/material/IconButton'
import MenuItem from '@mui/material/MenuItem'
import Typography from '@mui/material/Typography'
import { Controller, useForm, useWatch } from 'react-hook-form'
import { toast } from 'sonner'

import CustomTextField from '@core/components/mui/TextField'
import { createFinanceExpense, updateFinanceExpense } from '@/actions/financeExpense'
import FileUpload from '@/components/common/FileUpload'
import LoadingButtonContent from '@/components/LoadingButtonContent'
import CustomDatePicker from '@/components/inputs/CustomDatePicker'
import FormModal from '@/components/dialogs/FormModal'
import FormSectionCards, { FormSectionTitle } from '@/components/forms/FormSectionCards'
import SearchableSelect from '@/components/ui/SearchableSelect'
import { createFinanceExpenseSchema } from '@/schemas/financeExpense'
import { toDateInputValue } from '@/utils/contractDuration'
import { convertToBaseCurrency, formatCurrency, toFiniteNumber } from '@/utils/formatCurrency'

const defaultExpenseType = options =>
  options.expenseTypes.find(option => option.is_default)?.id || options.expenseTypes[0]?.id || ''

const emptyValues = options => ({
  vendor_payee: '',
  details: '',
  notes: '',
  expense_type_id: defaultExpenseType(options),
  project_id: '',
  spent_by_id: '',
  payment_method_id: '',
  expense_date: toDateInputValue(new Date()),
  quantity: '1',
  unit_price: '',
  currency: options.baseCurrency || 'AFN',
  exchange_rate: String(options.exchangeRate || '65'),
  receipt_url: ''
})

const FinanceExpenseFormDrawer = ({ open, expense, options, locale, dictionary, onClose, onSaved }) => {
  const {
    control,
    handleSubmit,
    reset,
    setValue,
    formState: { errors, isSubmitting }
  } = useForm({
    resolver: valibotResolver(createFinanceExpenseSchema(dictionary.validation)),
    defaultValues: emptyValues(options)
  })

  const quantity = useWatch({ control, name: 'quantity' })
  const unitPrice = useWatch({ control, name: 'unit_price' })
  const projectId = useWatch({ control, name: 'project_id' })
  const currency = useWatch({ control, name: 'currency' })
  const exchangeRate = useWatch({ control, name: 'exchange_rate' })
  const selectedProject = options.projects.find(project => project.id === projectId)
  const subTotal = Math.max(0, Number.parseInt(quantity, 10) || 0) * Math.max(0, toFiniteNumber(unitPrice))

  const amountBase = useMemo(
    () => convertToBaseCurrency(subTotal, currency, exchangeRate, options.baseCurrency),
    [currency, exchangeRate, options.baseCurrency, subTotal]
  )

  const totalUsd =
    currency === 'USD' ? subTotal : toFiniteNumber(exchangeRate) > 0 ? subTotal / toFiniteNumber(exchangeRate) : 0

  useEffect(() => {
    if (!open) return

    if (projectId) {
      if (!selectedProject) return

      setValue('currency', selectedProject.currency || options.baseCurrency || 'AFN', { shouldValidate: true })
      setValue('exchange_rate', String(selectedProject.exchange_rate || options.exchangeRate || '65'), {
        shouldValidate: true
      })

      return
    }

    setValue('currency', options.baseCurrency || 'AFN', { shouldValidate: true })
    setValue('exchange_rate', String(options.exchangeRate || '65'), { shouldValidate: true })
  }, [open, options.baseCurrency, options.exchangeRate, projectId, selectedProject, setValue])

  useEffect(() => {
    if (!open) return

    reset(
      expense
        ? {
            vendor_payee: expense.vendor_payee || '',
            details: expense.details || '',
            notes: expense.notes || '',
            expense_type_id: expense.expense_type_id || defaultExpenseType(options),
            project_id: expense.project_id || '',
            spent_by_id: expense.spent_by_id || '',
            payment_method_id: expense.payment_method_id || '',
            expense_date: toDateInputValue(expense.expense_date),
            quantity: String(expense.quantity || '1'),
            unit_price: String(expense.unit_price || ''),
            currency: expense.currency || options.baseCurrency || 'AFN',
            exchange_rate: String(expense.exchange_rate || options.exchangeRate || '65'),
            receipt_url: expense.receipt_url || ''
          }
        : emptyValues(options)
    )
  }, [expense, open, options, reset])

  const submit = async values => {
    const result = expense
      ? await updateFinanceExpense(expense.id, { ...values, locale })
      : await createFinanceExpense({ ...values, locale })

    if (!result.success) return toast.error(result.error || dictionary.messages.operationFailed)

    toast.success(result.message)
    onClose()
    await onSaved()
  }

  const requiredFields = new Set([
    'details',
    'expense_type_id',
    'expense_date',
    'quantity',
    'unit_price',
    'currency',
    'exchange_rate'
  ])

  const field = (name, label, props = {}) => {
    const FieldComponent = props.type === 'date' ? CustomDatePicker : CustomTextField
    const resolvedProps = props.type === 'date' ? { ...props, type: undefined, locale } : props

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
            error={Boolean(errors[name])}
            helperText={errors[name]?.message}
          />
        )}
      />
    )
  }

  const relationField = (name, label, items, getLabel) => (
    <Controller
      name={name}
      control={control}
      render={({ field: controllerField }) => (
        <SearchableSelect
          error={Boolean(errors[name])}
          getOptionLabel={getLabel}
          helperText={errors[name]?.message}
          label={label}
          options={items}
          value={controllerField.value || ''}
          onChange={controllerField.onChange}
        />
      )}
    />
  )

  return (
    <FormModal size='4xl' open={open} onClose={isSubmitting ? undefined : onClose}>
      <div className='form-surface-header flex items-start justify-between gap-4 border-be border-divider p-5'>
        <div>
          <Typography variant='h5'>{expense ? dictionary.form.editTitle : dictionary.form.addTitle}</Typography>
          <Typography color='text.secondary'>{dictionary.form.description}</Typography>
        </div>
        <IconButton onClick={onClose} disabled={isSubmitting} aria-label={dictionary.actions.close}>
          <i className='tabler-x' />
        </IconButton>
      </div>
      <form className='form-surface-scroll flex flex-1 flex-col gap-5 p-5' onSubmit={handleSubmit(submit)} noValidate>
        <FormSectionCards labels={[dictionary.tabs.general, dictionary.tabs.payment]}>
          <FormSectionTitle>{dictionary.tabs.general}</FormSectionTitle>
          <div className='grid grid-cols-12 gap-4 [&>*]:col-span-12 md:[&>*]:col-span-4'>
            {field('details', dictionary.fields.details)}
            <Controller
              name='expense_type_id'
              control={control}
              render={({ field: controllerField }) => (
                <SearchableSelect
                  error={Boolean(errors.expense_type_id)}
                  getOptionLabel={item => item.label}
                  helperText={errors.expense_type_id?.message}
                  label={dictionary.fields.expenseType}
                  options={options.expenseTypes}
                  required
                  value={controllerField.value || ''}
                  onChange={controllerField.onChange}
                />
              )}
            />
            {field('expense_date', dictionary.fields.expenseDate, {
              type: 'date',
              slotProps: { inputLabel: { shrink: true } }
            })}
          </div>

          <div className='grid grid-cols-12 gap-4 [&>*]:col-span-12 md:[&>*]:col-span-4'>
            {relationField(
              'project_id',
              dictionary.fields.project,
              options.projects,
              item => `${item.project_code} · ${item.title}`
            )}
            {field('vendor_payee', dictionary.fields.vendorPayee)}
            {relationField(
              'spent_by_id',
              dictionary.fields.spentBy,
              options.staff,
              item => `${item.full_name} · ${item.position}`
            )}
          </div>

          <div className='grid grid-cols-12 gap-4 [&>*]:col-span-12 md:[&>*]:col-span-3'>
            {field('quantity', dictionary.fields.quantity, { type: 'number', inputProps: { min: 1, step: 1 } })}
            {field('unit_price', dictionary.fields.unitPrice, { type: 'number', inputProps: { min: 0, step: '0.01' } })}
            <Controller
              name='currency'
              control={control}
              render={({ field: controllerField }) => (
                <CustomTextField
                  {...controllerField}
                  select
                  disabled={Boolean(selectedProject)}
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
              inputProps: { min: 0, step: '0.0001', readOnly: Boolean(selectedProject) }
            })}
          </div>

          <FormSectionTitle>{dictionary.tabs.payment}</FormSectionTitle>
          <Card variant='outlined'>
            <CardContent>
              <Typography variant='h6' className='mb-3'>
                {dictionary.form.calculation}
              </Typography>
              <div className='grid grid-cols-12 gap-4 [&>*]:col-span-12 sm:[&>*]:col-span-6 md:[&>*]:col-span-4'>
                <div>
                  <Typography variant='caption' color='text.secondary'>
                    {dictionary.form.subtotalPreview}
                  </Typography>
                  <Typography className='font-semibold text-error'>
                    {formatCurrency(subTotal, locale, currency)}
                  </Typography>
                </div>
                <div>
                  <Typography variant='caption' color='text.secondary'>
                    {dictionary.form.basePreview.replace('{currency}', options.baseCurrency)}
                  </Typography>
                  <Typography className='font-semibold'>
                    {formatCurrency(amountBase, locale, options.baseCurrency)}
                  </Typography>
                </div>
                <div>
                  <Typography variant='caption' color='text.secondary'>
                    {dictionary.form.usdPreview}
                  </Typography>
                  <Typography className='font-semibold'>{formatCurrency(totalUsd, locale, 'USD')}</Typography>
                </div>
              </div>
            </CardContent>
          </Card>

          <div className='form-field-full'>
            {field('notes', dictionary.fields.notes, {
              multiline: true,
              minRows: 7,
              placeholder: dictionary.placeholders.notes || '',
              sx: { '& .MuiInputBase-root': { alignItems: 'flex-start', minHeight: 200 } }
            })}
          </div>

          <Controller
            name='receipt_url'
            control={control}
            render={({ field: controllerField }) => (
              <FileUpload
                compact
                value={controllerField.value || ''}
                onChange={value => controllerField.onChange(value || '')}
                label={dictionary.fields.receipt}
                maxSizeMB={8}
                uploadType='expenseReceipt'
                accept={{
                  'application/pdf': ['.pdf'],
                  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': ['.docx'],
                  'text/plain': ['.txt'],
                  'image/avif': ['.avif'],
                  'image/bmp': ['.bmp'],
                  'image/gif': ['.gif'],
                  'image/jpeg': ['.jpg', '.jpeg'],
                  'image/png': ['.png'],
                  'image/svg+xml': ['.svg'],
                  'image/webp': ['.webp']
                }}
                translations={dictionary.upload}
              />
            )}
          />
          {errors.receipt_url && (
            <Typography variant='caption' color='error'>
              {errors.receipt_url.message}
            </Typography>
          )}
        </FormSectionCards>
        <div className='form-surface-actions -mx-5 -mb-5 mt-auto flex justify-end gap-3 px-5 pt-5'>
          <Button variant='tonal' color='secondary' onClick={onClose} disabled={isSubmitting}>
            {dictionary.actions.cancel}
          </Button>
          <Button type='submit' variant='contained' disabled={isSubmitting}>
            <LoadingButtonContent loading={isSubmitting} loadingLabel={dictionary.actions.saving}>
              {expense ? dictionary.actions.save : dictionary.actions.create}
            </LoadingButtonContent>
          </Button>
        </div>
      </form>
    </FormModal>
  )
}

export default FinanceExpenseFormDrawer
