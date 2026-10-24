'use client'

import { useEffect, useState } from 'react'

import Button from '@mui/material/Button'
import Dialog from '@mui/material/Dialog'
import DialogActions from '@mui/material/DialogActions'
import DialogContent from '@mui/material/DialogContent'
import DialogTitle from '@mui/material/DialogTitle'
import IconButton from '@mui/material/IconButton'
import Typography from '@mui/material/Typography'
import { toast } from 'sonner'

import CustomTextField from '@core/components/mui/TextField'
import { reverseFinanceIncome } from '@/actions/financeIncome'
import LoadingButtonContent from '@/components/LoadingButtonContent'
import { formatCurrency } from '@/utils/formatCurrency'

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
    <Dialog
      open={open}
      onClose={submitting ? undefined : onClose}
      fullWidth
      maxWidth='sm'
      slotProps={{ paper: { className: 'overflow-hidden rounded-2xl' } }}
    >
      <DialogTitle className='flex items-start justify-between gap-4 border-be border-divider px-5 py-4'>
        <div className='flex min-is-0 items-center gap-3'>
          <span className='flex size-10 shrink-0 items-center justify-center rounded-xl bg-errorLighter text-error'>
            <i className='tabler-arrow-back-up text-xl' />
          </span>
          <div>
            <Typography variant='h6' className='font-semibold'>
              {dictionary.actions.reverse}
            </Typography>
            <Typography variant='body2' color='text.secondary'>
              {dictionary.reversal.description}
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
              {dictionary.reversal.receipt}
            </Typography>
            <Typography className='mt-1 truncate font-semibold'>{income?.name}</Typography>
            <div className='mt-3 flex flex-wrap items-center justify-between gap-2'>
              <Typography variant='body2' color='text.secondary'>
                {income?.receipt_voucher_number || dictionary.common.notAvailable}
              </Typography>
              <Typography className='font-semibold text-error'>
                {formatCurrency(income?.paid_amount || 0, locale, income?.currency || 'AFN')}
              </Typography>
            </div>
          </div>
          <div>
            <CustomTextField
              autoFocus
              required
              fullWidth
              multiline
              minRows={3}
              label={dictionary.fields.reversalReason}
              value={reason}
              onChange={event => setReason(event.target.value)}
              error={Boolean(reason && !reason.trim())}
              helperText={reason && !reason.trim() ? dictionary.validation.required : dictionary.reversal.reasonHint}
            />
          </div>
        </div>
      </DialogContent>
      <DialogActions className='border-bs border-divider px-5 py-4'>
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
