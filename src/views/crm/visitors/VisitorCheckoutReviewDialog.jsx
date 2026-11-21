'use client'

import { useEffect, useState } from 'react'

import Alert from '@mui/material/Alert'
import Button from '@mui/material/Button'
import Dialog from '@mui/material/Dialog'
import DialogActions from '@mui/material/DialogActions'
import DialogContent from '@mui/material/DialogContent'
import DialogTitle from '@mui/material/DialogTitle'
import Typography from '@mui/material/Typography'

import CustomDatePicker from '@/components/inputs/CustomDatePicker'
import LoadingButtonContent from '@/components/LoadingButtonContent'
import { toLocalDateTimeValue } from '@/utils/visitorCheckout'

const localeMap = { en: 'en-US', fa: 'fa-AF', ps: 'ps-AF' }

const formatDateTime = (value, locale) =>
  new Intl.DateTimeFormat(localeMap[locale] || localeMap.en, { dateStyle: 'medium', timeStyle: 'short' }).format(
    new Date(value)
  )

const VisitorCheckoutReviewDialog = ({ open, visitor, locale, dictionary, loading, onClose, onConfirm }) => {
  const [checkOutTime, setCheckOutTime] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    if (!open) return

    setCheckOutTime(toLocalDateTimeValue(new Date()))
    setError('')
  }, [open])

  const submit = () => {
    const selected = new Date(checkOutTime)
    const checkedIn = new Date(visitor?.visited_at)

    if (
      !checkOutTime ||
      Number.isNaN(selected.getTime()) ||
      Number.isNaN(checkedIn.getTime()) ||
      selected < checkedIn ||
      selected > new Date()
    ) {
      setError(dictionary.checkout.invalidTime)

      return
    }

    onConfirm(selected.toISOString())
  }

  return (
    <Dialog
      open={open}
      onClose={loading ? undefined : onClose}
      fullWidth
      maxWidth='xs'
      PaperProps={{ className: 'visitor-checkout-review-dialog' }}
    >
      <DialogTitle component='div' className='flex items-center gap-3'>
        <span className='flex size-11 items-center justify-center rounded-full bg-warningLighter text-warning'>
          <i className='tabler-clock-exclamation text-2xl' />
        </span>
        <Typography component='span' variant='h5'>
          {dictionary.checkout.title}
        </Typography>
      </DialogTitle>
      <DialogContent dividers className='flex flex-col gap-4'>
        <Alert severity='warning' icon={<i className='tabler-alert-triangle text-xl' />}>
          {dictionary.checkout.description}
        </Alert>
        <div className='rounded-lg border border-divider bg-actionHover px-3 py-2.5'>
          <Typography variant='caption' color='text.secondary' className='block font-semibold uppercase tracking-wide'>
            {dictionary.fields.checkedIn}
          </Typography>
          <Typography className='mt-0.5 font-medium'>
            {visitor ? formatDateTime(visitor.visited_at, locale) : '—'}
          </Typography>
        </div>
        <CustomDatePicker
          mode='datetime'
          required
          label={dictionary.checkout.actualTime}
          value={checkOutTime}
          maxDate={toLocalDateTimeValue(new Date()).slice(0, 10)}
          error={Boolean(error)}
          helperText={error || dictionary.checkout.timeHint}
          onChange={value => {
            setCheckOutTime(value)
            if (error) setError('')
          }}
        />
      </DialogContent>
      <DialogActions className='p-5'>
        <Button variant='tonal' color='secondary' disabled={loading} onClick={onClose}>
          {dictionary.actions.cancel}
        </Button>
        <Button variant='contained' disabled={loading} onClick={submit}>
          <LoadingButtonContent loading={loading} loadingLabel={dictionary.checkout.confirming}>
            {dictionary.checkout.confirm}
          </LoadingButtonContent>
        </Button>
      </DialogActions>
    </Dialog>
  )
}

export default VisitorCheckoutReviewDialog
