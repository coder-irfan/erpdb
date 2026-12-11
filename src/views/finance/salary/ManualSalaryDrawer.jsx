'use client'

import { useEffect, useMemo } from 'react'

import { valibotResolver } from '@hookform/resolvers/valibot'
import Button from '@mui/material/Button'
import IconButton from '@mui/material/IconButton'
import MenuItem from '@mui/material/MenuItem'
import Typography from '@mui/material/Typography'
import { Controller, useForm, useWatch } from 'react-hook-form'
import { toast } from 'sonner'

import CustomTextField from '@core/components/mui/TextField'
import { createManualSalary, updateManualSalary } from '@/actions/financeSalary'
import LoadingButtonContent from '@/components/LoadingButtonContent'
import FormModal from '@/components/dialogs/FormModal'
import { createManualSalarySchema } from '@/schemas/financeSalary'

const valuesFor = ({ month, exchangeRate, salary }) => {
  const currency = salary?.currency || 'AFN'

  // An AFN payment still needs the USD/AFN quote for its historical USD
  // equivalent. Never carry a legacy staff-level 1.0000 into a new manual
  // AFN salary; that would make 3,500 AFN appear as $3,500.
  return {
    staff_id: salary?.staff_id || '',
    amount: salary?.base_salary ? String(salary.base_salary) : '',
    manual_reason: salary?.manual_reason || '',
    currency,
    exchange_rate: String(currency === 'USD' ? salary?.exchange_rate || exchangeRate || '65' : exchangeRate || '65'),
    timesheet_month: salary?.timesheet_month || month
  }
}

const ManualSalaryDrawer = ({
  open,
  month,
  staff,
  manualStaffIds = [],
  exchangeRate,
  locale,
  dictionary,
  salary,
  onClose,
  onSaved
}) => {
  const {
    control,
    handleSubmit,
    reset,
    setValue,
    formState: { errors, isSubmitting }
  } = useForm({
    resolver: valibotResolver(createManualSalarySchema(dictionary.validation)),
    defaultValues: valuesFor({ month, exchangeRate })
  })

  const staffId = useWatch({ control, name: 'staff_id' })
  const currency = useWatch({ control, name: 'currency' })
  const selectedStaff = useMemo(() => staff.find(item => item.id === staffId), [staff, staffId])

  useEffect(() => {
    if (open) reset(valuesFor({ month, exchangeRate, salary }))
  }, [exchangeRate, month, open, reset, salary])

  useEffect(() => {
    if (salary || !selectedStaff) return

    const selectedCurrency = selectedStaff.salary_currency === 'USD' ? 'USD' : 'AFN'

    setValue('amount', String(selectedStaff.salary || ''))
    setValue('currency', selectedCurrency)
    setValue(
      'exchange_rate',
      String(selectedCurrency === 'USD' ? selectedStaff.salary_exchange_rate || exchangeRate || '65' : exchangeRate || '65')
    )
  }, [exchangeRate, salary, selectedStaff, setValue])

  useEffect(() => {
    if (currency === 'AFN') setValue('exchange_rate', String(exchangeRate || '65'))
  }, [currency, exchangeRate, setValue])

  const submit = async values => {
    const result = salary
      ? await updateManualSalary(salary.id, { ...values, locale })
      : await createManualSalary({ ...values, timesheet_month: month, locale })

    if (!result.success) return toast.error(result.error || dictionary.messages.operationFailed)

    toast.success(result.message)
    onClose()
    await onSaved()
  }

  const field = (name, label, props = {}) => (
    <Controller
      name={name}
      control={control}
      render={({ field: controllerField }) => (
        <CustomTextField
          {...controllerField}
          {...props}
          value={controllerField.value ?? ''}
          label={label}
          error={Boolean(errors[name])}
          helperText={errors[name]?.message}
        />
      )}
    />
  )

  return (
    <FormModal size='md' open={open} onClose={isSubmitting ? undefined : onClose}>
      <div className='form-surface-header flex items-start justify-between gap-4 border-be border-divider p-5'>
        <div>
          <Typography variant='h5'>{salary ? dictionary.manual.editTitle : dictionary.manual.title}</Typography>
          <Typography color='text.secondary'>{dictionary.manual.month.replace('{month}', month)}</Typography>
        </div>
        <IconButton onClick={onClose} disabled={isSubmitting} aria-label={dictionary.actions.close}>
          <i className='tabler-x' />
        </IconButton>
      </div>
      <form className='form-surface-scroll flex flex-1 flex-col gap-5 p-5' onSubmit={handleSubmit(submit)} noValidate>
        <div className='grid grid-cols-1 gap-4 sm:grid-cols-12'>
          {salary ? (
            <CustomTextField
              disabled
              className='sm:col-span-6'
              label={dictionary.manual.staff}
              value={salary.staff?.full_name || ''}
            />
          ) : (
            <Controller
              name='staff_id'
              control={control}
              render={({ field: controllerField }) => (
                <CustomTextField
                  {...controllerField}
                  select
                  required
                  className='sm:col-span-6'
                  label={dictionary.manual.staff}
                  error={Boolean(errors.staff_id)}
                  helperText={errors.staff_id?.message}
                >
                  {staff.map(item => (
                    <MenuItem key={item.id} value={item.id} disabled={manualStaffIds.includes(item.id)}>
                      {item.full_name} — {item.position}
                    </MenuItem>
                  ))}
                </CustomTextField>
              )}
            />
          )}
          {field('amount', dictionary.manual.amount, {
            required: true,
            type: 'number',
            className: 'sm:col-span-6',
            inputProps: { min: 0.01, step: '0.01' }
          })}
          <Controller
            name='currency'
            control={control}
            render={({ field: controllerField }) => (
              <CustomTextField
                {...controllerField}
                select
                className='sm:col-span-6'
                label={dictionary.fields.currency}
                error={Boolean(errors.currency)}
              >
                <MenuItem value='AFN'>AFN</MenuItem>
                <MenuItem value='USD'>USD</MenuItem>
              </CustomTextField>
            )}
          />
          {currency === 'USD' &&
            field('exchange_rate', dictionary.fields.exchangeRate, {
              required: true,
              type: 'number',
              className: 'sm:col-span-6',
              inputProps: { min: 0.0001, step: '0.0001' }
            })}
          {field('manual_reason', dictionary.manual.reason, {
            required: true,
            className: currency === 'USD' ? 'sm:col-span-12' : 'sm:col-span-6',
            inputProps: { maxLength: 2000 }
          })}
        </div>
        <div className='form-surface-actions -mx-5 -mb-5 mt-auto flex justify-end gap-3 px-5 py-3'>
          <Button variant='tonal' color='secondary' onClick={onClose} disabled={isSubmitting}>
            {dictionary.actions.cancel}
          </Button>
          <Button type='submit' variant='contained' disabled={isSubmitting}>
            <LoadingButtonContent loading={isSubmitting} loadingLabel={dictionary.actions.saving}>
              {salary ? dictionary.manual.save : dictionary.manual.create}
            </LoadingButtonContent>
          </Button>
        </div>
      </form>
    </FormModal>
  )
}

export default ManualSalaryDrawer
