'use client'

import { useEffect, useState } from 'react'

import Typography from '@mui/material/Typography'
import { toast } from 'sonner'

import CustomTextField from '@core/components/mui/TextField'
import ConfirmationDeleteModal from '@/components/dialogs/ConfirmationDeleteModal'
import { toDateInputValue } from '@/utils/contractDuration'
import { formatCurrency } from '@/utils/formatCurrency'

const FinanceLoanRepaymentReversalDialog = ({ open, loan, repayment, locale, dictionary, onClose, onSaved }) => {
  const [reason, setReason] = useState('')
  const [reversalDate, setReversalDate] = useState('')
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (!open) return

    setReason('')
    setReversalDate(toDateInputValue(new Date()))
  }, [open, repayment])

  const submit = async () => {
    if (!reason.trim()) return toast.error(dictionary.validation.reversalReasonRequired)
    if (!reversalDate) return toast.error(dictionary.validation.reversalDateInvalid)

    setSaving(true)

    try {
      const response = await fetch(`/api/finance/loans/${loan.id}/repayments/${repayment.id}/reverse`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reason: reason.trim(), reversal_date: reversalDate, locale })
      })

      const result = await response.json()

      if (!response.ok || !result.success) {
        toast.error(result.error || dictionary.messages.operationFailed)

        return
      }

      toast.success(result.message)
      onClose()
      await onSaved()
    } catch {
      toast.error(dictionary.messages.operationFailed)
    } finally {
      setSaving(false)
    }
  }

  return (
    <ConfirmationDeleteModal
      open={open}
      title={dictionary.reversal.title}
      description={dictionary.reversal.description.replace('{loan}', loan?.loan_number || '')}
      confirmText={dictionary.reversal.confirm}
      cancelText={dictionary.actions.cancel}
      locale={locale}
      color='error'
      loading={saving}
      confirmDisabled={!reason.trim() || !reversalDate}
      onConfirm={submit}
      onClose={saving ? undefined : onClose}
    >
      <div className='flex flex-col gap-4'>
        <div className='rounded border border-warning/30 bg-secondaryLighter p-3 text-center'>
          <Typography variant='caption' color='text.secondary'>
            {dictionary.reversal.repaymentAmount}
          </Typography>
          <Typography className='font-semibold text-warning'>
            {formatCurrency(repayment?.amount, locale, repayment?.currency || loan?.currency)}
          </Typography>
        </div>
        <CustomTextField
          type='date'
          required
          label={dictionary.fields.reversalDate}
          value={reversalDate}
          onChange={event => setReversalDate(event.target.value)}
          inputProps={{ min: toDateInputValue(repayment?.repayment_date), max: toDateInputValue(new Date()) }}
        />
        <CustomTextField
          autoFocus
          required
          multiline
          minRows={3}
          label={dictionary.fields.reversalReason}
          value={reason}
          onChange={event => setReason(event.target.value)}
          inputProps={{ maxLength: 2000 }}
        />
      </div>
    </ConfirmationDeleteModal>
  )
}

export default FinanceLoanRepaymentReversalDialog
