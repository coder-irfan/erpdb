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

const ProjectLifecycleDialog = ({ open, project, mode, dictionary, loading, onClose, onConfirm }) => {
  const [reason, setReason] = useState('')
  const [error, setError] = useState('')
  const copy = mode === 'reopen' ? dictionary.reopen : dictionary.cancellation

  useEffect(() => {
    if (!open) return

    setReason('')
    setError('')
  }, [open, mode])

  const submit = async event => {
    event.preventDefault()
    const trimmedReason = reason.trim()

    if (!trimmedReason) {
      setError(copy.reasonRequired)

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
      maxWidth='sm'
      slotProps={{ paper: { className: 'project-lifecycle-dialog' } }}
    >
      <form onSubmit={submit}>
        <DialogTitle>{copy.title}</DialogTitle>
        <DialogContent dividers className='flex flex-col gap-4'>
          <Typography color='text.secondary'>
            {copy.description.replace('{project}', project?.project_code || copy.thisProject)}
          </Typography>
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
          <Button type='submit' color={mode === 'cancel' ? 'error' : 'primary'} variant='contained' disabled={loading}>
            <LoadingButtonContent loading={loading} loadingLabel={copy.processing}>
              {copy.confirm}
            </LoadingButtonContent>
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  )
}

export default ProjectLifecycleDialog
