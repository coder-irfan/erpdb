'use client'

import { useEffect } from 'react'

import { valibotResolver } from '@hookform/resolvers/valibot'
import Button from '@mui/material/Button'
import Dialog from '@mui/material/Dialog'
import DialogActions from '@mui/material/DialogActions'
import DialogContent from '@mui/material/DialogContent'
import DialogTitle from '@mui/material/DialogTitle'
import Typography from '@mui/material/Typography'
import { Controller, useForm } from 'react-hook-form'
import { toast } from 'sonner'

import CustomTextField from '@core/components/mui/TextField'
import { recordInvoicePayment } from '@/actions/invoices'
import LoadingButtonContent from '@/components/LoadingButtonContent'
import CustomDatePicker from '@/components/inputs/CustomDatePicker'
import SearchableSelect from '@/components/ui/SearchableSelect'
import DualCurrencyAmount from '@/components/currency/DualCurrencyAmount'
import { recordInvoicePaymentSchema } from '@/schemas/invoices'
import { toDateInputValue } from '@/utils/contractDuration'

const InvoicePaymentDialog = ({ open, invoice, paymentMethods, locale, dictionary, onClose, onSaved }) => {
  const {
    control,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting }
  } = useForm({
    resolver: valibotResolver(recordInvoicePaymentSchema(dictionary.validation)),
    defaultValues: { payment_date: toDateInputValue(new Date()), amount: '', payment_method_id: '', notes: '' }
  })

  useEffect(() => {
    if (!open || !invoice) return
    reset({
      payment_date: toDateInputValue(new Date()),
      amount: String(invoice.remaining_balance || invoice.amount),
      payment_method_id: paymentMethods.find(method => method.is_default)?.id || paymentMethods[0]?.id || '',
      notes: ''
    })
  }, [invoice, open, paymentMethods, reset])

  const submit = async values => {
    const result = await recordInvoicePayment(invoice.id, { ...values, locale })

    if (!result.success) return toast.error(result.error || dictionary.messages.paymentFailed)
    toast.success(result.message)
    onClose()
    await onSaved()
  }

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
    <Dialog
      open={open}
      onClose={isSubmitting ? undefined : onClose}
      fullWidth
      maxWidth='xs'
      PaperProps={{ className: 'form-dialog-paper w-[calc(100%-32px)] max-w-[500px]' }}
    >
      <DialogTitle>{dictionary.payment.title}</DialogTitle>
      <form onSubmit={handleSubmit(submit)} noValidate>
        <DialogContent dividers className='form-dialog-grid grid grid-cols-12 gap-4'>
          <div className='col-span-12 rounded border border-divider bg-actionHover p-4 flex gap-2 justify-between items-start'>
            <div className='flex flex-col gap-2'>
              <Typography className='font-semibold'>{invoice?.invoice_number}</Typography>
              <Typography color='text.secondary'>{invoice?.client.company_name}</Typography>
            </div>
            <Typography variant='h6' className='mt-2 text-success'>
              {invoice ? (
                <DualCurrencyAmount
                  amount={invoice.remaining_balance || invoice.amount}
                  currency={invoice.currency}
                  exchangeRate={invoice.exchange_rate}
                  locale={locale}
                  className='items-end'
                />
              ) : (
                '—'
              )}
            </Typography>
          </div>

          <div className='col-span-12 grid grid-cols-12 gap-4 [&>*]:col-span-12 md:[&>*]:col-span-6'>
            {field('payment_date', dictionary.payment.date, {
              type: 'date',
              slotProps: { inputLabel: { shrink: true } }
            })}
            {field('amount', dictionary.payment.amount, {
              type: 'number',
              inputProps: { min: 0.01, max: Number(invoice?.remaining_balance || 0), step: '0.01' }
            })}
          </div>

          <Controller
            name='payment_method_id'
            control={control}
            render={({ field }) => (
              <SearchableSelect
                className='col-span-12'
                error={Boolean(errors.payment_method_id)}
                getOptionLabel={method => method.label}
                helperText={errors.payment_method_id?.message}
                label={dictionary.payment.method}
                options={paymentMethods}
                value={field.value || ''}
                onChange={field.onChange}
              />
            )}
          />

          {field('notes', dictionary.payment.notes, { className: 'col-span-12', multiline: true, minRows: 2 })}

          <Typography variant='body2' color='text.secondary' className='col-span-12'>
            {dictionary.payment.ledgerNotice}
          </Typography>
        </DialogContent>

        <DialogActions className='p-5'>
          <Button variant='tonal' color='secondary' onClick={onClose} disabled={isSubmitting}>
            {dictionary.actions.cancel}
          </Button>
          <Button type='submit' variant='contained' color='success' disabled={isSubmitting}>
            <LoadingButtonContent loading={isSubmitting} loadingLabel={dictionary.payment.recording}>
              {dictionary.actions.confirmPayment}
            </LoadingButtonContent>
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  )
}

export default InvoicePaymentDialog
