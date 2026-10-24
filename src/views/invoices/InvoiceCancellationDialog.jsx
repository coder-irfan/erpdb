'use client'

import { useEffect, useState } from 'react'

import Button from '@mui/material/Button'
import Dialog from '@mui/material/Dialog'
import DialogContent from '@mui/material/DialogContent'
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
    <Dialog
      open={open}
      onClose={loading ? undefined : onClose}
      fullWidth
      maxWidth='xs'
      aria-labelledby='cancel-invoice-title'
      PaperProps={{ className: 'confirmation-dialog' }}
    >
      <form onSubmit={submit}>
        <DialogContent className='flex flex-col items-center px-5 pb-6 pt-7 text-center sm:px-8 sm:pb-8'>
          <div className='mb-4 flex size-14 items-center justify-center rounded-full bg-errorLighter text-error'>
            <i className='tabler-file-x text-3xl' />
          </div>
          <Typography id='cancel-invoice-title' variant='h5' className='font-semibold'>
            {dictionary.cancellation.title}
          </Typography>
          <Typography color='text.secondary' className='mt-2 max-is-[380px] leading-relaxed'>
            {dictionary.cancellation.description.replace(
              '{invoice}',
              invoice?.invoice_number || dictionary.cancellation.thisInvoice
            )}
          </Typography>
          {invoice?.invoice_number && (
            <div className='mt-4 w-full rounded border border-error/20 bg-errorLighter px-4 py-3'>
              <Typography className='break-words font-semibold' color='text.primary'>
                {invoice.invoice_number}
              </Typography>
            </div>
          )}
          <CustomTextField
            autoFocus
            required
            fullWidth
            multiline
            minRows={3}
            className='mt-4 text-start'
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
          <div className='mt-6 grid w-full grid-cols-2 gap-3'>
            <Button color='secondary' variant='tonal' disabled={loading} onClick={onClose}>
              {dictionary.actions.cancel}
            </Button>
            <Button type='submit' color='error' variant='contained' disabled={loading || !reason.trim()}>
              <LoadingButtonContent loading={loading} loadingLabel={dictionary.cancellation.cancelling}>
                {dictionary.cancellation.confirm}
              </LoadingButtonContent>
            </Button>
          </div>
        </DialogContent>
      </form>
    </Dialog>
  )
}

export default InvoiceCancellationDialog
