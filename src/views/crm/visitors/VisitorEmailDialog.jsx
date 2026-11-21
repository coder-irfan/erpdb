'use client'

import { useEffect, useState } from 'react'

import Button from '@mui/material/Button'
import Dialog from '@mui/material/Dialog'
import DialogActions from '@mui/material/DialogActions'
import DialogContent from '@mui/material/DialogContent'
import DialogTitle from '@mui/material/DialogTitle'
import Typography from '@mui/material/Typography'

import CustomTextField from '@core/components/mui/TextField'

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

const VisitorEmailDialog = ({ open, visitor, dictionary, onClose, onConfirm }) => {
  const [email, setEmail] = useState('')
  const [emailError, setEmailError] = useState('')

  useEffect(() => {
    if (!open) return

    setEmail(visitor?.email || '')
    setEmailError('')
  }, [open, visitor?.email])

  const submit = () => {
    const value = email.trim()

    if (!EMAIL_PATTERN.test(value)) {
      setEmailError(dictionary.validation.emailInvalid)

      return
    }

    onConfirm(value)
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      fullWidth
      maxWidth={false}
      PaperProps={{ className: 'visitor-convert-dialog' }}
    >
      <DialogTitle>{dictionary.convert.emailTitle}</DialogTitle>
      <DialogContent dividers className='form-dialog-grid grid grid-cols-12 gap-4'>
        <Typography className='col-span-12' color='text.secondary'>
          {dictionary.convert.emailDescription}
        </Typography>
        <CustomTextField
          autoFocus
          required
          type='email'
          label={dictionary.fields.email}
          value={email}
          error={Boolean(emailError)}
          helperText={emailError}
          onChange={event => {
            setEmail(event.target.value)
            if (emailError) setEmailError('')
          }}
          className='form-field-full is-full'
        />
      </DialogContent>
      <DialogActions className='p-5'>
        <Button variant='tonal' color='secondary' onClick={onClose}>
          {dictionary.actions.cancel}
        </Button>
        <Button variant='contained' onClick={submit}>
          {dictionary.actions.addEmail}
        </Button>
      </DialogActions>
    </Dialog>
  )
}

export default VisitorEmailDialog
