'use client'

import { useEffect, useState } from 'react'

import Button from '@mui/material/Button'
import Dialog from '@mui/material/Dialog'
import DialogActions from '@mui/material/DialogActions'
import DialogContent from '@mui/material/DialogContent'
import DialogTitle from '@mui/material/DialogTitle'
import Typography from '@mui/material/Typography'

import LoadingButtonContent from '@/components/LoadingButtonContent'
import CustomTextField from '@core/components/mui/TextField'

const TaskLifecycleDialog = ({ open, task, mode, dictionary, loading, onClose, onConfirm }) => {
  const [reason, setReason] = useState('')
  const [error, setError] = useState('')
  const copy = mode === 'reopen' ? dictionary.reopen : dictionary.completionOverride

  useEffect(() => {
    if (!open) return
    setReason('')
    setError('')
  }, [open, mode])

  const submit = async event => {
    event.preventDefault()
    const value = reason.trim()

    if (!value) {
      setError(copy.reasonRequired)
      
return
    }

    const result = await onConfirm(value)

    if (result?.success === false) setError(result.error || dictionary.messages.operationFailed)
  }

  return (
    <Dialog
      open={open}
      onClose={loading ? undefined : onClose}
      fullWidth
      maxWidth='xs'
      slotProps={{ paper: { className: 'task-lifecycle-dialog' } }}
    >
      <form onSubmit={submit}>
        <DialogTitle>{copy.title}</DialogTitle>
        <DialogContent dividers className='flex flex-col gap-4'>
          <Typography color='text.secondary'>{copy.description.replace('{task}', task?.title || copy.thisTask)}</Typography>
          <CustomTextField
            autoFocus
            required
            multiline
            minRows={3}
            label={copy.reasonLabel}
            placeholder={copy.reasonPlaceholder}
            value={reason}
            error={Boolean(error)}
            helperText={error || copy.reasonHelp}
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
          <Button type='submit' variant='contained' disabled={loading}>
            <LoadingButtonContent loading={loading} loadingLabel={copy.processing}>
              {copy.confirm}
            </LoadingButtonContent>
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  )
}

export default TaskLifecycleDialog
