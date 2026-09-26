'use client'

import { useEffect, useMemo } from 'react'

import { valibotResolver } from '@hookform/resolvers/valibot'
import Autocomplete from '@mui/material/Autocomplete'
import Button from '@mui/material/Button'
import Card from '@mui/material/Card'
import CardContent from '@mui/material/CardContent'
import Chip from '@mui/material/Chip'
import IconButton from '@mui/material/IconButton'
import MenuItem from '@mui/material/MenuItem'
import Typography from '@mui/material/Typography'
import { Controller, useForm, useWatch } from 'react-hook-form'
import { toast } from 'sonner'

import CustomTextField from '@core/components/mui/TextField'
import { createFinanceExpense, updateFinanceExpense } from '@/actions/financeExpense'
import FileUpload from '@/components/common/FileUpload'
import LoadingButtonContent from '@/components/LoadingButtonContent'
import FormModal from '@/components/dialogs/FormModal'
import FormSectionCards from '@/components/forms/FormSectionCards'
import { createFinanceExpenseSchema } from '@/schemas/financeExpense'
import { toDateInputValue } from '@/utils/contractDuration'
import { convertToBaseCurrency, formatCurrency, toFiniteNumber } from '@/utils/formatCurrency'

const defaultExpenseType = options =>
  options.expenseTypes.find(option => option.is_default)?.id || options.expenseTypes[0]?.id || ''

const SectionTitle = ({ children }) => children

const emptyValues = options => ({
  vendor_payee: '',
  details: '',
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
    'vendor_payee',
    'details',
    'expense_type_id',
    'expense_date',
    'quantity',
    'unit_price',
    'currency',
    'exchange_rate'
  ])

  const field = (name, label, props = {}) => (
    <Controller
      name={name}
      control={control}
      render={({ field: controllerField }) => (
        <CustomTextField
          {...controllerField}
          {...props}
          required={requiredFields.has(name)}
          value={controllerField.value ?? ''}
          label={label}
          error={Boolean(errors[name])}
          helperText={errors[name]?.message}
        />
      )}
    />
  )

  const relationField = (name, label, items, getLabel) => (
    <Controller
      name={name}
      control={control}
      render={({ field: controllerField }) => (
        <Autocomplete
          options={items}
          value={items.find(item => item.id === controllerField.value) || null}
          onChange={(_, value) => controllerField.onChange(value?.id || '')}
          getOptionLabel={getLabel}
          isOptionEqualToValue={(option, value) => option.id === value.id}
          renderInput={params => (
            <CustomTextField
              {...params}
              label={label}
              error={Boolean(errors[name])}
              helperText={errors[name]?.message}
            />
          )}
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
        <FormSectionCards
          labels={[
            dictionary.tabs?.general || 'Expense information',
            dictionary.tabs?.payment || 'Payment and evidence'
          ]}
        >
          <SectionTitle>{dictionary.tabs?.general || 'Expense information'}</SectionTitle>
          <div className='flex items-center justify-between gap-3 rounded border border-divider p-3'>
            <div>
              <Typography variant='caption' color='text.secondary'>
                {dictionary.fields.approvalStatus}
              </Typography>
              <Typography variant='body2'>{dictionary.form.statusManagedHint}</Typography>
            </div>
            <Chip
              size='small'
              variant='tonal'
              color={expense?.approval_status === 'REJECTED' ? 'error' : 'warning'}
              label={dictionary.status[expense?.approval_status || 'PENDING_APPROVAL']}
            />
          </div>

          {field('vendor_payee', dictionary.fields.vendorPayee, { className: 'form-field-full' })}
          <div className='grid grid-cols-12 gap-4 [&>*]:col-span-12 md:[&>*]:col-span-4'>
            <Controller
              name='expense_type_id'
              control={control}
              render={({ field: controllerField }) => (
                <CustomTextField
                  {...controllerField}
                  select
                  value={controllerField.value || ''}
                  label={dictionary.fields.expenseType}
                  required
                  error={Boolean(errors.expense_type_id)}
                  helperText={errors.expense_type_id?.message}
                  slotProps={{
                    select: {
                      displayEmpty: true,
                      renderValue: selected => options.expenseTypes.find(item => item.id === selected)?.label || ''
                    }
                  }}
                >
                  {options.expenseTypes.map(item => (
                    <MenuItem key={item.id} value={item.id}>
                      {item.label}
                    </MenuItem>
                  ))}
                </CustomTextField>
              )}
            />
            {field('expense_date', dictionary.fields.expenseDate, {
              type: 'date',
              slotProps: { inputLabel: { shrink: true } }
            })}
            {relationField(
              'project_id',
              dictionary.fields.project,
              options.projects,
              item => `${item.project_code} · ${item.title}`
            )}
          </div>
          {field('details', dictionary.fields.details, {
            className: 'form-field-full',
            multiline: true,
            minRows: 3
          })}

          <SectionTitle>{dictionary.tabs?.payment || 'Payment and evidence'}</SectionTitle>
          <div className='grid grid-cols-12 gap-4 [&>*]:col-span-12 md:[&>*]:col-span-4'>
            {relationField(
              'spent_by_id',
              dictionary.fields.spentBy,
              options.staff,
              item => `${item.full_name} · ${item.position}`
            )}
            {field('quantity', dictionary.fields.quantity, { type: 'number', inputProps: { min: 1, step: 1 } })}
            {field('unit_price', dictionary.fields.unitPrice, { type: 'number', inputProps: { min: 0, step: '0.01' } })}
          </div>
          <div className='grid grid-cols-12 gap-4 [&>*]:col-span-12 md:[&>*]:col-span-6'>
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

          <Controller
            name='receipt_url'
            control={control}
            render={({ field: controllerField }) => (
              <FileUpload
                compact
                value={controllerField.value || ''}
                onChange={value => controllerField.onChange(value || '')}
                label={dictionary.fields.receipt}
                maxSizeMB={4}
                uploadType='expenseReceipt'
                accept={{
                  'application/pdf': ['.pdf'],
                  'image/jpeg': ['.jpg', '.jpeg'],
                  'image/png': ['.png'],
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
