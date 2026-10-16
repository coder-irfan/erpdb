'use client'

import { useEffect, useMemo, useState } from 'react'

import Button from '@mui/material/Button'
import Dialog from '@mui/material/Dialog'
import DialogActions from '@mui/material/DialogActions'
import DialogContent from '@mui/material/DialogContent'
import DialogTitle from '@mui/material/DialogTitle'
import MenuItem from '@mui/material/MenuItem'
import Typography from '@mui/material/Typography'
import { toast } from 'sonner'

import CustomTextField from '@core/components/mui/TextField'
import LoadingButtonContent from '@/components/LoadingButtonContent'

const STOCK_COUNT_REASONS = ['PHYSICAL_AUDIT_DISCREPANCY', 'DAMAGED', 'LOST']

const InventoryStockCountDialog = ({ open, item, locale, dictionary, onClose, onSaved }) => {
  const [countedQuantity, setCountedQuantity] = useState('')
  const [reason, setReason] = useState('PHYSICAL_AUDIT_DISCREPANCY')
  const [notes, setNotes] = useState('')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  const expectedQuantity = Number(item?.quantity_in_stock || 0)
  const difference = useMemo(() => Number(countedQuantity || 0) - expectedQuantity, [countedQuantity, expectedQuantity])

  useEffect(() => {
    if (!open) return

    setCountedQuantity(String(item?.quantity_in_stock ?? 0))
    setReason('PHYSICAL_AUDIT_DISCREPANCY')
    setNotes('')
    setError('')
  }, [item, open])

  const submit = async () => {
    if (!/^\d+$/.test(countedQuantity) || !Number.isSafeInteger(Number(countedQuantity))) {
      return setError(dictionary.validation.quantityInvalid)
    }

    setSaving(true)

    try {
      const response = await fetch(`/api/finance/inventory/${item.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          operation: 'STOCK_COUNT',
          counted_quantity: countedQuantity,
          reason,
          notes,
          locale
        })
      })

      const result = await response.json()

      if (!response.ok || !result.success) return toast.error(result.error || dictionary.messages.operationFailed)

      toast.success(result.message)
      onClose()
      await onSaved()
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog
      open={open}
      onClose={saving ? undefined : onClose}
      fullWidth
      maxWidth='sm'
      PaperProps={{ className: 'form-dialog-paper w-[calc(100%-32px)] max-w-[500px]' }}
    >
      <DialogTitle>{dictionary.stockCount.title}</DialogTitle>
      <DialogContent dividers className='form-dialog-grid grid grid-cols-12 gap-4 [&>*]:col-span-12'>
        <Typography color='text.secondary'>{dictionary.stockCount.description}</Typography>
        <div className='grid grid-cols-12 gap-3 rounded bg-actionHover p-3 [&>*]:col-span-12 sm:[&>*]:col-span-3'>
          <div>
            <Typography variant='caption' color='text.secondary'>{dictionary.stockCount.expected}</Typography>
            <Typography variant='h6'>{expectedQuantity}</Typography>
          </div>
          <div>
            <Typography variant='caption' color='text.secondary'>{dictionary.stockCount.counted}</Typography>
            <Typography variant='h6'>{countedQuantity || 0}</Typography>
          </div>
          <div className='sm:col-span-6'>
            <Typography variant='caption' color='text.secondary'>{dictionary.stockCount.difference}</Typography>
            <Typography variant='h6' className={difference < 0 ? 'text-error' : difference > 0 ? 'text-success' : ''}>
              {difference > 0 ? '+' : ''}{difference}
            </Typography>
          </div>
        </div>
        <CustomTextField
          autoFocus
          type='text'
          label={dictionary.stockCount.counted}
          value={countedQuantity}
          onChange={event => {
            if (event.target.value === '' || /^\d+$/.test(event.target.value)) {
              setCountedQuantity(event.target.value)
              setError('')
            }
          }}
          error={Boolean(error)}
          helperText={error}
          inputProps={{ inputMode: 'numeric', pattern: '[0-9]*' }}
        />
        <CustomTextField select label={dictionary.adjust.reason} value={reason} onChange={event => setReason(event.target.value)}>
          {STOCK_COUNT_REASONS.map(value => (
            <MenuItem key={value} value={value}>{dictionary.stockCount.reasons[value]}</MenuItem>
          ))}
        </CustomTextField>
        <CustomTextField
          multiline
          minRows={3}
          label={dictionary.adjust.notes}
          value={notes}
          onChange={event => setNotes(event.target.value)}
        />
      </DialogContent>
      <DialogActions className='gap-2 p-5'>
        <Button variant='tonal' color='secondary' disabled={saving} onClick={onClose}>{dictionary.actions.cancel}</Button>
        <Button variant='contained' disabled={saving} onClick={submit}>
          <LoadingButtonContent loading={saving} loadingLabel={dictionary.actions.saving}>
            {dictionary.stockCount.record}
          </LoadingButtonContent>
        </Button>
      </DialogActions>
    </Dialog>
  )
}

export default InventoryStockCountDialog
