'use client'

import { useEffect, useState } from 'react'

import Button from '@mui/material/Button'
import Dialog from '@mui/material/Dialog'
import DialogActions from '@mui/material/DialogActions'
import DialogContent from '@mui/material/DialogContent'
import DialogTitle from '@mui/material/DialogTitle'
import Typography from '@mui/material/Typography'
import { toast } from 'sonner'

import CustomTextField from '@core/components/mui/TextField'
import { reverseFinanceIncome } from '@/actions/financeIncome'
import LoadingButtonContent from '@/components/LoadingButtonContent'

const FinanceIncomeReversalDialog = ({ open, income, locale, dictionary, onClose, onSaved }) => {
  const [reason, setReason] = useState('')
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    if (open) setReason('')
  }, [open])

  const submit = async () => {
    if (!reason.trim()) return toast.error(dictionary.validation.required)

    setSubmitting(true)
    const result = await reverseFinanceIncome(income.id, { reason, locale })

    setSubmitting(false)

    if (!result.success) return toast.error(result.error || dictionary.messages.operationFailed)

    toast.success(result.message)
    onClose()
    await onSaved()
  }

  return (
    <Dialog open={open} onClose={submitting ? undefined : onClose} fullWidth maxWidth='sm'>
      <DialogTitle>{dictionary.actions.reverse}</DialogTitle>
      <DialogContent>
        <div className='flex flex-col gap-4 pt-2'>
          <Typography color='text.secondary'>{dictionary.reversal.description}</Typography>
          <Typography className='font-medium'>{income?.name}</Typography>
          <CustomTextField
            autoFocus
            required
            multiline
            minRows={3}
            label={dictionary.fields.reversalReason}
            value={reason}
            onChange={event => setReason(event.target.value)}
            error={Boolean(reason && !reason.trim())}
            helperText={reason && !reason.trim() ? dictionary.validation.required : undefined}
          />
        </div>
      </DialogContent>
      <DialogActions>
        <Button color='secondary' variant='tonal' onClick={onClose} disabled={submitting}>
          {dictionary.actions.cancel}
        </Button>
        <Button color='error' variant='contained' onClick={submit} disabled={submitting || !reason.trim()}>
          <LoadingButtonContent loading={submitting} loadingLabel={dictionary.actions.saving}>
            {dictionary.actions.reverse}
          </LoadingButtonContent>
        </Button>
      </DialogActions>
    </Dialog>
  )
}

export default FinanceIncomeReversalDialog
