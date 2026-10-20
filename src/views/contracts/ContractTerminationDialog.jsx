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
import CustomDatePicker from '@/components/inputs/CustomDatePicker'
import { toDateInputValue } from '@/utils/contractDuration'

const ContractTerminationDialog = ({
  open,
  contract,
  dictionary,
  locale = 'en',
  loading,
  maxWidth = 'sm',
  onClose,
  onConfirm
}) => {
  const [reason, setReason] = useState('')
  const [effectiveDate, setEffectiveDate] = useState('')
  const [attempted, setAttempted] = useState(false)

  useEffect(() => {
    if (!open) return

    setReason('')
    setEffectiveDate(toDateInputValue(new Date()))
    setAttempted(false)
  }, [open])

  const submit = async event => {
    event.preventDefault()
    setAttempted(true)

    if (!reason.trim() || !effectiveDate) return
    await onConfirm(reason.trim(), effectiveDate)
  }

  return (
    <Dialog open={open} onClose={loading ? undefined : onClose} fullWidth maxWidth={maxWidth}>
      <form onSubmit={submit}>
        <DialogTitle>{dictionary.termination.title}</DialogTitle>
        <DialogContent dividers className='form-dialog-grid grid grid-cols-12 gap-4'>
          <Typography color='text.secondary'>
            {dictionary.termination.description.replace(
              '{contract}',
              contract?.contract_number || dictionary.termination.thisContract
            )}
          </Typography>
          <CustomTextField
            autoFocus
            multiline
            minRows={4}
            label={dictionary.fields.terminationReason}
            value={reason}
            error={attempted && !reason.trim()}
            helperText={
              attempted && !reason.trim()
                ? dictionary.validation.terminationReasonRequired
                : dictionary.termination.auditHelp
            }
            onChange={event => setReason(event.target.value)}
          />
          <CustomDatePicker
            required
            locale={locale}
            label={dictionary.fields.terminationEffectiveDate || dictionary.fields.terminationDate}
            value={effectiveDate}
            minDate={contract?.start_date}
            maxDate={new Date()}
            error={attempted && !effectiveDate}
            helperText={attempted && !effectiveDate ? dictionary.validation.terminationEffectiveDateInvalid : undefined}
            onChange={setEffectiveDate}
          />
        </DialogContent>
        <DialogActions>
          <Button color='secondary' variant='tonal' disabled={loading} onClick={onClose}>
            {dictionary.actions.cancel}
          </Button>
          <Button type='submit' color='error' variant='contained' disabled={loading}>
            <LoadingButtonContent loading={loading} loadingLabel={dictionary.termination.terminating}>
              {dictionary.termination.confirm}
            </LoadingButtonContent>
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  )
}

export default ContractTerminationDialog
