'use client'

import { useEffect, useState } from 'react'

import Alert from '@mui/material/Alert'
import Button from '@mui/material/Button'
import Dialog from '@mui/material/Dialog'
import DialogContent from '@mui/material/DialogContent'
import Typography from '@mui/material/Typography'

import LoadingButtonContent from '@/components/LoadingButtonContent'
import { getSharedDictionary } from '@/data/dictionaries/shared'

const toneClasses = {
  error: 'bg-errorLighter text-error',
  warning: 'bg-secondaryLighter text-warning',
  primary: 'bg-primaryLighter text-primary',
  success: 'bg-successLighter text-success',
  info: 'bg-infoLighter text-info',
  secondary: 'bg-secondaryLighter text-secondary'
}

const ConfirmationDeleteModal = ({
  open,
  title,
  description,
  message,
  itemName,
  confirmText,
  cancelText,
  locale = 'en',
  loading = false,
  error = '',
  confirmDisabled = false,
  color = 'error',
  maxWidth = 'xs',
  paperSx,
  children,
  onConfirm,
  onClose
}) => {
  const shared = getSharedDictionary(locale)
  const [internalLoading, setInternalLoading] = useState(false)
  const [internalError, setInternalError] = useState('')
  const resolvedDescription = description || message || shared.delete.description
  const pending = loading || internalLoading
  const visibleError = error || internalError
  const hasItemToken = Boolean(itemName && resolvedDescription.includes('{name}'))
  const descriptionParts = hasItemToken ? resolvedDescription.split('{name}') : null

  useEffect(() => {
    if (open) setInternalError('')
  }, [open])

  const handleClose = () => {
    if (!pending) onClose?.()
  }

  const handleConfirm = async () => {
    if (pending || confirmDisabled) return

    setInternalLoading(true)
    setInternalError('')

    try {
      const result = await onConfirm?.()

      if (result === false || result?.success === false) {
        setInternalError(result?.error || shared.delete.operationFailed)
      }
    } catch (confirmationError) {
      setInternalError(
        confirmationError instanceof Error && confirmationError.message
          ? confirmationError.message
          : shared.delete.operationFailed
      )
    } finally {
      setInternalLoading(false)
    }
  }

  return (
    <Dialog
      open={open}
      onClose={handleClose}
      fullWidth
      maxWidth={maxWidth}
      aria-labelledby='confirmation-delete-title'
      PaperProps={{ className: 'confirmation-dialog', sx: paperSx }}
    >
      <DialogContent className='flex flex-col items-center px-5 pb-6 pt-7 text-center sm:px-8 sm:pb-8'>
        <div
          className={`mb-4 flex size-14 items-center justify-center rounded-full ${toneClasses[color] || toneClasses.error}`}
        >
          <i className='tabler-alert-triangle text-3xl' />
        </div>
        <Typography id='confirmation-delete-title' variant='h5' className='font-semibold'>
          {title || shared.delete.title}
        </Typography>
        <Typography color='text.secondary' className='mt-2 max-is-[360px] leading-relaxed'>
          {hasItemToken ? (
            <>
              {descriptionParts[0]}
              <Typography component='span' className='font-semibold' color='text.primary'>
                {itemName}
              </Typography>
              {descriptionParts.slice(1).join('{name}')}
            </>
          ) : (
            resolvedDescription
          )}
        </Typography>
        {itemName && !hasItemToken && (
          <div className='mt-4 w-full rounded border border-error/20 bg-errorLighter px-4 py-3'>
            <Typography className='break-words font-semibold' color='text.primary'>
              {itemName}
            </Typography>
          </div>
        )}
        {children && <div className='mt-4 w-full text-start'>{children}</div>}
        {visibleError && (
          <Alert severity='error' className='mt-4 w-full text-start'>
            {visibleError}
          </Alert>
        )}
        <div className='mt-6 grid w-full grid-cols-2 gap-3'>
          <Button variant='tonal' color='secondary' onClick={handleClose} disabled={pending}>
            {cancelText || shared.actions.cancel}
          </Button>
          <Button variant='contained' color={color} onClick={handleConfirm} disabled={pending || confirmDisabled} autoFocus>
            <LoadingButtonContent loading={pending} loadingLabel={confirmText || shared.actions.delete}>
              {confirmText || shared.actions.delete}
            </LoadingButtonContent>
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}

export default ConfirmationDeleteModal
