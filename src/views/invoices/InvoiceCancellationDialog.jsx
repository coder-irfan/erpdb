'use client'

import { useEffect, useState } from 'react'

import Button from '@mui/material/Button'
import Dialog from '@mui/material/Dialog'
import DialogActions from '@mui/material/DialogActions'
import DialogContent from '@mui/material/DialogContent'
import DialogTitle from '@mui/material/DialogTitle'
import Typography from '@mui/material/Typography'

import CustomTextField from '@core/components/mui/TextField'
import LoadingButtonContent from '@/components/LoadingButtonContent'

const InvoiceCancellationDialog = ({ open, invoice, dictionary, loading, onClose, onConfirm }) => {
  const [reason, setReason] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    if (!open) return

    setReason('')
    setError('')
  }, [open])

  const submit = async event => {
    event.preventDefault()
    const trimmedReason = reason.trim()

    if (!trimmedReason) {
      setError(dictionary.validation.cancellationReasonRequired)

      return
    }

    const result = await onConfirm(trimmedReason)

    if (result?.success === false) setError(result.error || dictionary.messages.operationFailed)
  }

  return (
    <Dialog open={open} onClose={loading ? undefined : onClose} fullWidth maxWidth='xs'>
      <form onSubmit={submit}>
        <DialogTitle>{dictionary.cancellation.title}</DialogTitle>
        <DialogContent dividers className='flex flex-col gap-4'>
          <Typography color='text.secondary'>
            {dictionary.cancellation.description.replace('{invoice}', invoice?.invoice_number || dictionary.cancellation.thisInvoice)}
          </Typography>
          <CustomTextField
            autoFocus
            required
            multiline
            minRows={3}
            label={dictionary.cancellation.reasonLabel}
            placeholder={dictionary.cancellation.reasonPlaceholder}
            value={reason}
            error={Boolean(error)}
            helperText={error || dictionary.cancellation.reasonHelp}
            inputProps={{ maxLength: 1000 }}
            onChange={event => {
              setReason(event.target.value)
              if (error) setError('')
            }}
          />
        </DialogContent>
        <DialogActions>
          <Button color='secondary' variant='tonal' disabled={loading} onClick={onClose}>
            {dictionary.actions.cancel}
          </Button>
          <Button type='submit' color='error' variant='contained' disabled={loading}>
            <LoadingButtonContent loading={loading} loadingLabel={dictionary.cancellation.cancelling}>
              {dictionary.cancellation.confirm}
            </LoadingButtonContent>
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  )
}

export default InvoiceCancellationDialog
