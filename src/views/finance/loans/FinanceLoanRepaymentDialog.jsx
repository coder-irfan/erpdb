'use client'

import { useEffect, useState } from 'react'

import MenuItem from '@mui/material/MenuItem'
import Typography from '@mui/material/Typography'
import { toast } from 'sonner'

import CustomTextField from '@core/components/mui/TextField'
import ConfirmationDeleteModal from '@/components/dialogs/ConfirmationDeleteModal'
import CustomDatePicker from '@/components/inputs/CustomDatePicker'
import { toDateInputValue } from '@/utils/contractDuration'
import { formatCurrency, toFiniteNumber } from '@/utils/formatCurrency'

const FinanceLoanRepaymentDialog = ({ open, loan, paymentMethods = [], locale, dictionary, onClose, onSaved }) => {
  const [amount, setAmount] = useState('')
  const [paymentMethodId, setPaymentMethodId] = useState('')
  const [repaymentDate, setRepaymentDate] = useState('')
  const [referenceId, setReferenceId] = useState('')
  const [notes, setNotes] = useState('')
  const [saving, setSaving] = useState(false)
  const remainingBalance = toFiniteNumber(loan?.remaining_balance)
  const enteredAmount = toFiniteNumber(amount)

  const repaymentExceedsBalanceMessage = dictionary.validation.repaymentExceedsBalance

  const overBalanceError =
    amount && enteredAmount > remainingBalance
      ? repaymentExceedsBalanceMessage.replace('{balance}', formatCurrency(remainingBalance, locale, loan?.currency))
      : ''

  useEffect(() => {
    if (open) {
      setAmount(
        String(Math.min(toFiniteNumber(loan?.monthly_deduction), toFiniteNumber(loan?.remaining_balance)) || '')
      )
      setPaymentMethodId(paymentMethods.find(method => method.is_default)?.id || paymentMethods[0]?.id || '')
      setRepaymentDate(toDateInputValue(new Date()))
      setReferenceId('')
      setNotes('')
    }
  }, [loan, open, paymentMethods])

  const submit = async () => {
    if (toFiniteNumber(amount) <= 0) return toast.error(dictionary.validation.amountInvalid)
    if (!paymentMethodId) return toast.error(dictionary.validation.required)
    if (!repaymentDate) return toast.error(dictionary.validation.dateInvalid)
    if (overBalanceError) return

    const paymentMethod = paymentMethods.find(method => method.id === paymentMethodId)

    setSaving(true)

    const response = await fetch(`/api/finance/loans/${loan.id}/repay`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        repayment_amount: amount,
        source: paymentMethod?.value === 'BANK_TRANSFER' ? 'MANUAL_BANK' : 'MANUAL_CASH',
        repayment_date: repaymentDate,
        payment_method_id: paymentMethodId,
        reference_id: referenceId.trim(),
        notes: notes.trim(),
        locale
      })
    })

    const result = await response.json()

    if (!response.ok || !result.success) toast.error(result.error || dictionary.messages.operationFailed)
    else {
      toast.success(result.message)
      onClose()
      await onSaved()
    }

    setSaving(false)
  }

  return (
    <ConfirmationDeleteModal
      open={open}
      title={dictionary.repayment.title}
      description={dictionary.repayment.description.replace('{loan}', loan?.loan_number || '')}
      confirmText={dictionary.repayment.confirm}
      cancelText={dictionary.actions.cancel}
      locale={locale}
      color='success'
      maxWidth={false}
      paperSx={{ width: 'calc(100% - 64px)', maxWidth: '544px' }}
      loading={saving}
      confirmDisabled={
        enteredAmount <= 0 || !paymentMethodId || !repaymentDate || Boolean(overBalanceError)
      }
      onConfirm={submit}
      onClose={onClose}
    >
      <div className='grid grid-cols-12 gap-4'>
        <div className='col-span-12 rounded border border-error/20 bg-errorLighter p-3 text-center'>
          <Typography variant='caption' color='text.secondary'>
            {dictionary.fields.remaining}
          </Typography>
          <Typography className='font-semibold text-error'>
            {formatCurrency(loan?.remaining_balance, locale, loan?.currency)}
          </Typography>
        </div>
        <CustomTextField
          autoFocus
          type='number'
          label={dictionary.fields.repayment}
          value={amount}
          onChange={event => setAmount(event.target.value)}
          error={Boolean(overBalanceError)}
          helperText={overBalanceError}
          inputProps={{ min: 0.01, max: remainingBalance, step: '0.01' }}
          className='col-span-12'
        />
        <CustomDatePicker
          required
          label={dictionary.fields.paymentDate}
          value={repaymentDate}
          onChange={setRepaymentDate}
          minDate={toDateInputValue(loan?.issue_date)}
          maxDate={toDateInputValue(new Date())}
          locale={locale}
          className='col-span-12 lg:col-span-6'
        />
        <CustomTextField
          select
          required
          label={dictionary.detail.paymentMethod}
          value={paymentMethodId}
          onChange={event => setPaymentMethodId(event.target.value)}
          className='col-span-12 lg:col-span-6'
        >
          {paymentMethods.map(method => (
            <MenuItem key={method.id} value={method.id}>
              {method.label}
            </MenuItem>
          ))}
        </CustomTextField>
        <CustomTextField
          label={dictionary.fields.paymentReference}
          value={referenceId}
          onChange={event => setReferenceId(event.target.value)}
          inputProps={{ maxLength: 191 }}
          className='col-span-12'
        />
        <CustomTextField
          multiline
          minRows={2}
          label={dictionary.fields.repaymentNotes}
          value={notes}
          onChange={event => setNotes(event.target.value)}
          inputProps={{ maxLength: 2000 }}
          className='col-span-12'
        />
      </div>
    </ConfirmationDeleteModal>
  )
}

export default FinanceLoanRepaymentDialog
