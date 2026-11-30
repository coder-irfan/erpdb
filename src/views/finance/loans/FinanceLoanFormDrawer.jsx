'use client'

import { useEffect, useMemo } from 'react'

import { valibotResolver } from '@hookform/resolvers/valibot'
import Button from '@mui/material/Button'
import Card from '@mui/material/Card'
import CardContent from '@mui/material/CardContent'
import IconButton from '@mui/material/IconButton'
import MenuItem from '@mui/material/MenuItem'
import FormControlLabel from '@mui/material/FormControlLabel'
import Switch from '@mui/material/Switch'
import Typography from '@mui/material/Typography'
import { Controller, useForm, useWatch } from 'react-hook-form'
import { toast } from 'sonner'

import CustomTextField from '@core/components/mui/TextField'
import LoadingButtonContent from '@/components/LoadingButtonContent'
import CustomDatePicker from '@/components/inputs/CustomDatePicker'
import FormModal from '@/components/dialogs/FormModal'
import FormSectionCards, { FormSectionTitle } from '@/components/forms/FormSectionCards'
import SearchableSelect from '@/components/ui/SearchableSelect'
import { createFinanceLoanSchema } from '@/schemas/financeLoan'
import { toDateInputValue } from '@/utils/contractDuration'
import { convertToBaseCurrency, formatCurrency, toFiniteNumber } from '@/utils/formatCurrency'
import { addUtcMonths, calculateAmortizationSchedule } from '@/utils/loanCalculations'
import DualCurrencyAmount from '@/components/currency/DualCurrencyAmount'

const ScheduleItem = ({ label, value, emphasized = false }) => (
  <div className='min-is-0 rounded-xl border border-divider/70 bg-backgroundPaper px-3 py-2.5'>
    <Typography
      variant='caption'
      color='text.secondary'
      className='block text-[11px] font-semibold uppercase tracking-wide'
    >
      {label}
    </Typography>
    <Typography className={`mt-1 break-words text-sm ${emphasized ? 'font-semibold text-primary' : 'font-medium'}`}>
      {value}
    </Typography>
  </div>
)

const emptyValues = (options, loanType = 'STAFF', loan = null) => {
  const issueDate = new Date()

  if (loan) {
    return {
      loan_type: loan.loan_type,
      staff_id: loan.staff_id || loan.staff?.id || '',
      entity_name: loan.entity_name || '',
      lender_type: loan.lender_type || 'BANK',
      total_amount: String(loan.total_amount ?? ''),
      monthly_deduction: String(loan.monthly_deduction ?? '1'),
      currency: loan.currency || options.baseCurrency || 'AFN',
      exchange_rate: String(loan.exchange_rate || options.exchangeRate || '65'),
      issue_date: toDateInputValue(loan.issue_date),
      repayment_start_date: toDateInputValue(loan.repayment_start_date),
      auto_deduct: Boolean(loan.auto_deduct),
      annual_interest_rate: String(loan.annual_interest_rate ?? '0'),
      tenure_months: String(loan.tenure_months ?? '12'),
      funding_payment_method_id: loan.funding_payment_method_id || '',
      reason: loan.reason || ''
    }
  }

  return {
    loan_type: loanType,
    staff_id: '',
    entity_name: '',
    lender_type: 'BANK',
    total_amount: '',

    // Corporate loans calculate their own payment, but the shared schema still
    // needs a valid value for this staff-only field.
    monthly_deduction: '1',
    currency: options.baseCurrency || 'AFN',
    exchange_rate: String(options.exchangeRate || '65'),
    issue_date: toDateInputValue(issueDate),
    repayment_start_date: toDateInputValue(addUtcMonths(issueDate, 1)),
    auto_deduct: true,
    annual_interest_rate: '0',
    tenure_months: '12',
    funding_payment_method_id: '',
    reason: ''
  }
}

const FinanceLoanFormDrawer = ({
  open,
  initialLoanType = 'STAFF',
  initialLoan = null,
  options,
  locale,
  dictionary,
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
    resolver: valibotResolver(createFinanceLoanSchema(dictionary.validation)),
    defaultValues: emptyValues(options, initialLoanType)
  })

  const loanType = useWatch({ control, name: 'loan_type' })
  const fieldLabels = loanType === 'CORPORATE' ? dictionary.liabilityFields || dictionary.fields : dictionary.fields
  const totalAmount = useWatch({ control, name: 'total_amount' })
  const currency = useWatch({ control, name: 'currency' })
  const exchangeRate = useWatch({ control, name: 'exchange_rate' })
  const interestRate = useWatch({ control, name: 'annual_interest_rate' })
  const tenureMonths = useWatch({ control, name: 'tenure_months' })
  const issueDate = useWatch({ control, name: 'issue_date' })
  const repaymentStartDate = useWatch({ control, name: 'repayment_start_date' })

  const amountBase = useMemo(
    () => convertToBaseCurrency(totalAmount, currency, exchangeRate, 'AFN'),
    [currency, exchangeRate, totalAmount]
  )

  const amortization = useMemo(
    () =>
      calculateAmortizationSchedule({
        principal: totalAmount,
        annualInterestRate: interestRate,
        tenureMonths,
        issueDate,
        repaymentStartDate
      }),
    [interestRate, issueDate, repaymentStartDate, tenureMonths, totalAmount]
  )

  const totalProfit = useMemo(
    () => amortization.reduce((total, row) => total + toFiniteNumber(row.interest_amount), 0),
    [amortization]
  )

  const totalPayable = useMemo(
    () => amortization.reduce((total, row) => total + toFiniteNumber(row.payment_amount), 0),
    [amortization]
  )

  useEffect(() => {
    if (open) reset(emptyValues(options, initialLoanType, initialLoan))
  }, [initialLoan, initialLoanType, open, options, reset])

  useEffect(() => {
    if (!issueDate || initialLoan) return

    const nextStartDate = addUtcMonths(issueDate, 1)

    if (!Number.isNaN(nextStartDate.getTime())) {
      setValue('repayment_start_date', toDateInputValue(nextStartDate))
    }
  }, [initialLoan, issueDate, setValue])

  const submit = async values => {
    try {
      const response = await fetch(initialLoan ? `/api/finance/loans/${initialLoan.id}` : '/api/finance/loans', {
        method: initialLoan ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...values, locale })
      })

      const result = await response.json()

      if (!response.ok || !result.success) return toast.error(result.error || dictionary.messages.operationFailed)

      toast.success(result.message)
      onClose()
      await onSaved()
    } catch {
      toast.error(dictionary.messages.operationFailed)
    }
  }

  const submitInvalid = formErrors => {
    const firstError = Object.values(formErrors).find(error => error?.message)

    toast.error(firstError?.message || dictionary.messages.operationFailed)
  }

  const requiredFields = new Set(['total_amount', 'currency', 'exchange_rate', 'issue_date'])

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
            required={requiredFields.has(name) || (loanType === 'CORPORATE' && name === 'entity_name')}
            value={controllerField.value ?? ''}
            label={label}
            error={Boolean(errors[name])}
            helperText={errors[name]?.message}
          />
        )}
      />
    )
  }

  return (
    <FormModal size='4xl' open={open} onClose={isSubmitting ? undefined : onClose}>
      <div className='form-surface-header flex items-start justify-between gap-4 border-be border-divider p-5'>
        <div>
          <Typography variant='h5'>{initialLoan ? dictionary.actions.edit : dictionary.form.title}</Typography>
        </div>
        <IconButton onClick={onClose} disabled={isSubmitting}>
          <i className='tabler-x' />
        </IconButton>
      </div>
      <form
        className='form-surface-scroll flex flex-1 flex-col gap-5 p-5'
        onSubmit={handleSubmit(submit, submitInvalid)}
        noValidate
      >
        <FormSectionCards labels={[dictionary.tabs.general, dictionary.tabs.schedule, dictionary.tabs.terms]}>
          <FormSectionTitle>{dictionary.tabs.general}</FormSectionTitle>
          {loanType === 'STAFF' && (
            <div className='grid grid-cols-12 gap-4 [&>*]:col-span-12 md:[&>*]:col-span-4'>
              <Controller
                name='staff_id'
                control={control}
                render={({ field }) => (
                  <SearchableSelect
                    className='form-field-full'
                    error={Boolean(errors.staff_id)}
                    getOptionLabel={item => `${item.full_name} · ${item.position}`}
                    helperText={errors.staff_id?.message}
                    label={dictionary.fields.staff}
                    options={options.staff}
                    required
                    value={field.value || ''}
                    onChange={field.onChange}
                  />
                )}
              />
              {field('total_amount', dictionary.fields.total, {
                type: 'number',
                inputProps: { min: 0.01, step: '0.01' }
              })}
              {field('monthly_deduction', dictionary.fields.monthly, {
                type: 'number',
                inputProps: { min: 0.01, step: '0.01' }
              })}
            </div>
          )}
          {loanType === 'STAFF' ? (
            <>
              <div className='grid grid-cols-12 gap-4 [&>*]:col-span-12 md:[&>*]:col-span-3'>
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
                  disabled: currency === 'AFN',
                  inputProps: { min: 0.0001, step: '0.0001' }
                })}
                {field('issue_date', dictionary.fields.issueDate, {
                  type: 'date',
                  slotProps: { inputLabel: { shrink: true } }
                })}
                {field('repayment_start_date', dictionary.fields.repaymentStartDate, {
                  type: 'date',
                  slotProps: { inputLabel: { shrink: true } }
                })}
              </div>
            </>
          ) : (
            <>
              <div className='grid grid-cols-12 gap-4 [&>*]:col-span-12 md:[&>*]:col-span-4'>
                {field('entity_name', fieldLabels.lenderName)}
                <Controller
                  name='lender_type'
                  control={control}
                  render={({ field }) => (
                    <CustomTextField {...field} select label={fieldLabels.lenderType}>
                      <MenuItem value='BANK'>{dictionary.lenderTypes.BANK}</MenuItem>
                      <MenuItem value='EXTERNAL_BUSINESS'>{dictionary.lenderTypes.EXTERNAL_BUSINESS}</MenuItem>
                      <MenuItem value='OWNER'>{dictionary.lenderTypes.OWNER}</MenuItem>
                    </CustomTextField>
                  )}
                />
                <Controller
                  name='funding_payment_method_id'
                  control={control}
                  render={({ field }) => (
                    <CustomTextField
                      {...field}
                      select
                      required
                      error={Boolean(errors.funding_payment_method_id)}
                      helperText={errors.funding_payment_method_id?.message}
                      label={fieldLabels.fundingAccount || dictionary.fields.fundingAccount}
                    >
                      {options.paymentMethods.map(method => (
                        <MenuItem key={method.id} value={method.id}>
                          {method.label}
                        </MenuItem>
                      ))}
                    </CustomTextField>
                  )}
                />
              </div>
              <div className='grid grid-cols-12 gap-4 [&>*]:col-span-12 md:[&>*]:col-span-4'>
                {field('total_amount', fieldLabels.total, {
                  type: 'number',
                  inputProps: { min: 0.01, step: '0.01' }
                })}
                <Controller
                  name='currency'
                  control={control}
                  render={({ field }) => (
                    <CustomTextField {...field} select required label={fieldLabels.currency}>
                      <MenuItem value='AFN'>AFN</MenuItem>
                      <MenuItem value='USD'>USD</MenuItem>
                    </CustomTextField>
                  )}
                />
                {field('exchange_rate', fieldLabels.exchangeRate, {
                  type: 'number',
                  disabled: currency === 'AFN',
                  inputProps: { min: 0.0001, step: '0.0001' }
                })}
              </div>
              <div className='grid grid-cols-12 gap-4 [&>*]:col-span-12 md:[&>*]:col-span-3'>
                <div className='col-span-12 md:col-span-3'>
                  {field('issue_date', fieldLabels.issueDate, {
                    type: 'date',
                    slotProps: { inputLabel: { shrink: true } }
                  })}
                </div>
                <div className='col-span-12 md:col-span-3'>
                  {field('repayment_start_date', fieldLabels.repaymentStartDate, {
                    type: 'date',
                    slotProps: { inputLabel: { shrink: true } }
                  })}
                </div>
                <div className='col-span-12 md:col-span-3'>
                  {field('annual_interest_rate', fieldLabels.interestRate, {
                    type: 'number',
                    inputProps: { min: 0, step: '0.0001' }
                  })}
                </div>
                <div className='col-span-12 md:col-span-3'>
                  {field('tenure_months', fieldLabels.tenureMonths, {
                    type: 'number',
                    inputProps: { min: 1, step: 1 }
                  })}
                </div>
              </div>
            </>
          )}
          <FormSectionTitle>{dictionary.tabs.schedule}</FormSectionTitle>
          <Card variant='outlined'>
            <CardContent>
              <Typography variant='h6' className='mb-3'>
                {dictionary.form.calculation}
              </Typography>
              <div className='grid grid-cols-12 gap-4 [&>*]:col-span-12 sm:[&>*]:col-span-6'>
                <div>
                  <Typography variant='caption' color='text.secondary'>
                    {fieldLabels.total}
                  </Typography>
                  <Typography className='font-semibold'>
                    {formatCurrency(toFiniteNumber(totalAmount), locale, currency)}
                  </Typography>
                </div>
                <div>
                  <Typography variant='caption' color='text.secondary'>
                    {currency === 'AFN' ? dictionary.form.afnBaseAmount : dictionary.form.baseEquivalent}
                  </Typography>
                  <Typography className='font-semibold text-primary'>
                    <DualCurrencyAmount
                      amount={totalAmount}
                      amountBase={amountBase}
                      currency={currency}
                      exchangeRate={exchangeRate}
                      locale={locale}
                    />
                  </Typography>
                </div>
                {loanType === 'CORPORATE' && amortization.length > 0 && (
                  <>
                    <div>
                      <Typography variant='caption' color='text.secondary'>
                        {dictionary.form.totalProfit}
                      </Typography>
                      <Typography className='font-semibold'>{formatCurrency(totalProfit, locale, currency)}</Typography>
                    </div>
                    <div>
                      <Typography variant='caption' color='text.secondary'>
                        {dictionary.form.totalPayable}
                      </Typography>
                      <Typography className='font-semibold text-primary'>
                        {formatCurrency(totalPayable, locale, currency)}
                      </Typography>
                    </div>
                    <div>
                      <Typography variant='caption' color='text.secondary'>
                        {dictionary.table.monthlyPayment}
                      </Typography>
                      <Typography className='font-semibold'>
                        {formatCurrency(amortization[0].payment_amount, locale, currency)}
                      </Typography>
                    </div>
                    <div>
                      <Typography variant='caption' color='text.secondary'>
                        {dictionary.form.firstPayment}
                      </Typography>
                      <Typography className='font-semibold'>{toDateInputValue(amortization[0].due_date)}</Typography>
                    </div>
                  </>
                )}
              </div>
            </CardContent>
          </Card>
          {loanType === 'CORPORATE' && amortization.length > 0 && (
            <Card className='overflow-hidden rounded-2xl border border-divider/70 bg-backgroundPaper shadow-sm'>
              <CardContent className='p-0'>
                <div className='border-be border-divider px-4 py-4 sm:px-5'>
                  <Typography variant='subtitle1' className='font-semibold'>
                    {dictionary.form.amortizationSchedule}
                  </Typography>
                  <Typography variant='body2' color='text.secondary' className='mt-1'>
                    {dictionary.form.amountsIn.replace('{currency}', currency)}
                  </Typography>
                </div>
                <div className='hidden lg:block'>
                  <table className='w-full table-fixed text-sm'>
                    <thead className='bg-actionHover/60 text-xs text-textSecondary'>
                      <tr>
                        <th className='w-14 px-4 py-3 text-start font-semibold'>#</th>
                        <th className='px-3 py-3 text-start font-semibold'>{dictionary.schedule.due}</th>
                        <th className='px-3 py-3 text-end font-semibold'>{dictionary.schedule.principal}</th>
                        <th className='px-3 py-3 text-end font-semibold'>{dictionary.schedule.interest}</th>
                        <th className='px-3 py-3 text-end font-semibold'>{dictionary.schedule.payment}</th>
                        <th className='px-4 py-3 text-end font-semibold'>{dictionary.schedule.balance}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {amortization.map(row => (
                        <tr key={row.installment_number} className='border-bs border-divider last:border-0'>
                          <td className='px-4 py-3 font-medium'>{row.installment_number}</td>
                          <td className='px-3 py-3'>{toDateInputValue(row.due_date)}</td>
                          <td className='px-3 py-3 text-end'>
                            {formatCurrency(row.principal_amount, locale, currency)}
                          </td>
                          <td className='px-3 py-3 text-end'>
                            {formatCurrency(row.interest_amount, locale, currency)}
                          </td>
                          <td className='px-3 py-3 text-end font-semibold text-primary'>
                            {formatCurrency(row.payment_amount, locale, currency)}
                          </td>
                          <td className='px-4 py-3 text-end'>
                            {formatCurrency(row.remaining_principal, locale, currency)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <div className='flex flex-col gap-3 p-3 sm:p-4 lg:hidden'>
                  {amortization.map(row => (
                    <div
                      key={row.installment_number}
                      className='rounded-xl border border-divider/70 bg-backgroundDefault/40 p-3'
                    >
                      <div className='mb-3 flex items-center justify-between gap-3'>
                        <Typography className='font-semibold'>#{row.installment_number}</Typography>
                        <Typography variant='body2' color='text.secondary'>
                          {toDateInputValue(row.due_date)}
                        </Typography>
                      </div>
                      <div className='grid grid-cols-2 gap-2.5'>
                        <ScheduleItem
                          label={dictionary.schedule.principal}
                          value={formatCurrency(row.principal_amount, locale, currency)}
                        />
                        <ScheduleItem
                          label={dictionary.schedule.interest}
                          value={formatCurrency(row.interest_amount, locale, currency)}
                        />
                        <ScheduleItem
                          label={dictionary.schedule.payment}
                          value={formatCurrency(row.payment_amount, locale, currency)}
                          emphasized
                        />
                        <ScheduleItem
                          label={dictionary.schedule.balance}
                          value={formatCurrency(row.remaining_principal, locale, currency)}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}
          <FormSectionTitle>{dictionary.tabs.terms}</FormSectionTitle>
          {loanType === 'STAFF' && (
            <Controller
              name='auto_deduct'
              control={control}
              render={({ field }) => (
                <FormControlLabel
                  control={<Switch checked={field.value} onChange={event => field.onChange(event.target.checked)} />}
                  label={dictionary.fields.autoDeduct}
                />
              )}
            />
          )}
          {field('reason', fieldLabels.reason, { multiline: true, minRows: 3 })}
        </FormSectionCards>
        <div className='form-surface-actions -mx-5 -mb-5 mt-auto flex justify-end gap-3 px-5 pt-5'>
          <Button variant='tonal' color='secondary' disabled={isSubmitting} onClick={onClose}>
            {dictionary.actions.cancel}
          </Button>
          <Button type='submit' variant='contained' disabled={isSubmitting}>
            <LoadingButtonContent loading={isSubmitting} loadingLabel={dictionary.actions.saving}>
              {initialLoan ? dictionary.actions.save : dictionary.actions.create}
            </LoadingButtonContent>
          </Button>
        </div>
      </form>
    </FormModal>
  )
}

export default FinanceLoanFormDrawer
