'use client'

import { useEffect, useState } from 'react'

import Typography from '@mui/material/Typography'
import { toast } from 'sonner'

import CustomTextField from '@core/components/mui/TextField'
import ConfirmationDeleteModal from '@/components/dialogs/ConfirmationDeleteModal'
import { formatCurrency, toFiniteNumber } from '@/utils/formatCurrency'

const FinanceLoanRepaymentDialog = ({ open, loan, locale, dictionary, onClose, onSaved }) => {
  const [amount, setAmount] = useState('')
  const [saving, setSaving] = useState(false)
  const remainingBalance = toFiniteNumber(loan?.remaining_balance)
  const enteredAmount = toFiniteNumber(amount)

  const repaymentExceedsBalanceMessage =
    dictionary.validation?.repaymentExceedsBalance ||
    'Repayment amount cannot exceed the remaining balance of {balance}.'

  const overBalanceError =
    amount && enteredAmount > remainingBalance
      ? repaymentExceedsBalanceMessage.replace('{balance}', formatCurrency(remainingBalance, locale, loan?.currency))
      : ''

  useEffect(() => {
    if (open)
      setAmount(
        String(Math.min(toFiniteNumber(loan?.monthly_deduction), toFiniteNumber(loan?.remaining_balance)) || '')
      )
  }, [loan, open])

  const submit = async () => {
    if (toFiniteNumber(amount) <= 0) return toast.error(dictionary.validation.amountInvalid)
    if (overBalanceError) return

    setSaving(true)

    const response = await fetch(`/api/finance/loans/${loan.id}/repay`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ repayment_amount: amount, source: 'MANUAL', locale })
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
      loading={saving}
      confirmDisabled={enteredAmount <= 0 || Boolean(overBalanceError)}
      onConfirm={submit}
      onClose={onClose}
    >
      <div className='flex flex-col gap-4'>
        <div className='rounded border border-error/20 bg-errorLighter p-3 text-center'>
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
        />
      </div>
    </ConfirmationDeleteModal>
  )
}

export default FinanceLoanRepaymentDialog
