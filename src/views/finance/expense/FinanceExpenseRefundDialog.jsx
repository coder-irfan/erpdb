'use client'

import { useEffect, useState } from 'react'

import Button from '@mui/material/Button'
import Dialog from '@mui/material/Dialog'
import DialogActions from '@mui/material/DialogActions'
import DialogContent from '@mui/material/DialogContent'
import DialogTitle from '@mui/material/DialogTitle'
import IconButton from '@mui/material/IconButton'
import MenuItem from '@mui/material/MenuItem'
import Typography from '@mui/material/Typography'
import { toast } from 'sonner'

import CustomTextField from '@core/components/mui/TextField'
import { getFinanceExpensePaymentMethods, reverseFinanceExpense } from '@/actions/financeExpense'
import LoadingButtonContent from '@/components/LoadingButtonContent'
import CustomDatePicker from '@/components/inputs/CustomDatePicker'
import { toDateInputValue } from '@/utils/contractDuration'
import { formatCurrency } from '@/utils/formatCurrency'

const FinanceExpenseRefundDialog = ({ open, expense, paymentMethods = [], locale, dictionary, onClose, onSaved }) => {
  const [reason, setReason] = useState('')
  const [refundDate, setRefundDate] = useState('')
  const [paymentMethodId, setPaymentMethodId] = useState('')
  const [refundPaymentMethods, setRefundPaymentMethods] = useState(paymentMethods)
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    if (!open) return undefined

    let active = true

    // Payment methods are shared with Invoice Options. Fetch them directly so
    // this dropdown remains available even if the broader expense form's
    // projects, staff, or categories request cannot be completed.
    const loadPaymentMethods = async () => {
      try {
        const result = await getFinanceExpensePaymentMethods({ locale })

        if (active && result.success) setRefundPaymentMethods(result.data)
      } catch {
        // Keep the payment methods already supplied by the expense screen.
      }
    }

    setRefundPaymentMethods(paymentMethods)
    void loadPaymentMethods()

    return () => {
      active = false
    }
  }, [locale, open, paymentMethods])

  useEffect(() => {
    if (!open) return

    setReason('')
    setRefundDate(toDateInputValue(new Date()))
    setPaymentMethodId(
      refundPaymentMethods.find(method => method.is_default)?.id || refundPaymentMethods[0]?.id || ''
    )
  }, [open, refundPaymentMethods])

  const submit = async () => {
    if (!reason.trim() || !refundDate || !paymentMethodId) return toast.error(dictionary.validation.required)

    setSubmitting(true)

    const result = await reverseFinanceExpense(expense.id, {
      reason,
      refund_date: refundDate,
      payment_method_id: paymentMethodId,
      locale
    })

    setSubmitting(false)

    if (!result.success) return toast.error(result.error || dictionary.messages.operationFailed)

    toast.success(result.message)
    onClose()
    await onSaved()
  }

  return (
    <Dialog
      open={open}
      onClose={submitting ? undefined : onClose}
      fullWidth
      maxWidth='sm'
      slotProps={{ paper: { className: 'overflow-hidden rounded-2xl' } }}
    >
      <DialogTitle className='flex items-start justify-between gap-4 border-be border-divider px-5 py-4'>
        <div className='flex min-is-0 items-center gap-3'>
          <span className='flex size-10 shrink-0 items-center justify-center rounded-xl bg-secondaryLighter text-warning'>
            <i className='tabler-receipt-refund text-xl' />
          </span>
          <div>
            <Typography variant='h6' className='font-semibold'>
              {dictionary.actions.refund}
            </Typography>
            <Typography variant='body2' color='text.secondary'>
              {dictionary.refund.description}
            </Typography>
          </div>
        </div>
        <IconButton size='small' onClick={onClose} disabled={submitting} aria-label={dictionary.actions.close}>
          <i className='tabler-x' />
        </IconButton>
      </DialogTitle>
      <DialogContent className='px-5 py-5'>
        <div className='flex flex-col gap-5'>
          <div className='rounded-xl border border-divider bg-actionHover/50 p-4'>
            <Typography variant='caption' color='text.secondary' className='block font-medium'>
              {dictionary.refund.originalExpense}
            </Typography>
            <Typography className='mt-1 truncate font-semibold'>
              {expense?.details || expense?.vendor_payee || dictionary.common.notAvailable}
            </Typography>
            <div className='mt-3 flex flex-wrap items-center justify-between gap-2'>
              <Typography variant='body2' color='text.secondary'>
                {expense?.voucher_number || dictionary.common.notAvailable}
              </Typography>
              <Typography className='font-semibold text-warning'>
                {formatCurrency(expense?.sub_total || 0, locale, expense?.currency || 'AFN')}
              </Typography>
            </div>
          </div>
          <CustomTextField
            autoFocus
            required
            fullWidth
            multiline
            minRows={3}
            label={dictionary.fields.refundReason}
            value={reason}
            onChange={event => setReason(event.target.value)}
            error={Boolean(reason && !reason.trim())}
            helperText={reason && !reason.trim() ? dictionary.validation.required : dictionary.refund.reasonHint}
          />
          <div className='grid grid-cols-1 gap-4 sm:grid-cols-2'>
            <CustomDatePicker
              required
              fullWidth
              label={dictionary.fields.refundDate}
              value={refundDate}
              onChange={value => setRefundDate(value || '')}
              locale={locale}
            />
            <CustomTextField
              required
              fullWidth
              select
              label={dictionary.fields.refundPaymentMethod}
              value={paymentMethodId}
              onChange={event => setPaymentMethodId(event.target.value)}
            >
              {refundPaymentMethods.map(method => (
                <MenuItem key={method.id} value={method.id}>
                  {method.label}
                </MenuItem>
              ))}
            </CustomTextField>
          </div>
        </div>
      </DialogContent>
      <DialogActions className='border-bs border-divider px-5 py-4'>
        <Button color='secondary' variant='tonal' onClick={onClose} disabled={submitting}>
          {dictionary.actions.cancel}
        </Button>
        <Button
          color='warning'
          variant='contained'
          startIcon={<i className='tabler-receipt-refund' />}
          onClick={submit}
          disabled={submitting || !reason.trim() || !refundDate || !paymentMethodId}
        >
          <LoadingButtonContent loading={submitting} loadingLabel={dictionary.actions.saving}>
            {dictionary.actions.refund}
          </LoadingButtonContent>
        </Button>
      </DialogActions>
    </Dialog>
  )
}

export default FinanceExpenseRefundDialog
