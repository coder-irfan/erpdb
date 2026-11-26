'use client'

import { useEffect, useMemo, useState } from 'react'

import Button from '@mui/material/Button'
import DialogActions from '@mui/material/DialogActions'
import IconButton from '@mui/material/IconButton'
import Typography from '@mui/material/Typography'
import { toast } from 'sonner'

import CustomTextField from '@core/components/mui/TextField'
import FormModal from '@/components/dialogs/FormModal'
import FormSectionCards, { FormSectionTitle } from '@/components/forms/FormSectionCards'
import LoadingButtonContent from '@/components/LoadingButtonContent'

const returnedQuantities = handover => {
  const totals = new Map()

  for (const reversal of handover?.returns || []) {
    for (const item of reversal.items || [])
      totals.set(item.handover_item_id, (totals.get(item.handover_item_id) || 0) + Number(item.quantity || 0))
  }

  return totals
}

const AssetHandoverReturnDialog = ({ open, handover, locale, dictionary, onClose, onReturned }) => {
  const [quantities, setQuantities] = useState({})
  const [notes, setNotes] = useState('')
  const [saving, setSaving] = useState(false)

  const returned = useMemo(() => returnedQuantities(handover), [handover])

  const outstandingItems = useMemo(
    () =>
      (handover?.items || []).map(item => ({
        ...item,
        outstanding: Math.max(0, Number(item.quantity || 0) - (returned.get(item.id) || 0))
      })),
    [handover, returned]
  )

  useEffect(() => {
    if (!open) return

    setQuantities(Object.fromEntries(outstandingItems.map(item => [item.id, '0'])))
    setNotes('')
  }, [open, handover?.id]) // eslint-disable-line react-hooks/exhaustive-deps

  const submit = async () => {
    const items = outstandingItems
      .map(item => ({ handover_item_id: item.id, quantity: Number.parseInt(quantities[item.id] || '0', 10) || 0 }))
      .filter(item => item.quantity > 0)

    if (!items.length || !notes.trim()) return toast.error(dictionary.handover.messages.returnValidation)

    setSaving(true)

    try {
      const response = await fetch(`/api/finance/inventory/handovers/${handover.id}/returns`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ locale, notes, items })
      })

      const result = await response.json()

      if (!response.ok || !result.success)
        return toast.error(result.error || dictionary.handover.messages.operationFailed)

      toast.success(result.message)
      onReturned(result.data)
    } catch {
      toast.error(dictionary.handover.messages.operationFailed)
    } finally {
      setSaving(false)
    }
  }

  if (!handover) return null

  return (
    <FormModal open={open} onClose={saving ? undefined : onClose} size='lg'>
      <div className='form-surface-header flex items-start justify-between gap-4 border-be border-divider p-5'>
        <div>
          <Typography variant='h5'>{dictionary.handover.returnTitle}</Typography>
          <Typography variant='body2' color='text.secondary' className='mt-1'>
            {dictionary.handover.returnDescription}
          </Typography>
        </div>
        <IconButton aria-label={dictionary.actions.cancel} disabled={saving} onClick={onClose}>
          <i className='tabler-x' />
        </IconButton>
      </div>
      <div className='form-surface-scroll flex flex-1 flex-col gap-5 p-5'>
        <FormSectionCards labels={[dictionary.handover.items, dictionary.handover.returnReason]}>
          <FormSectionTitle>{dictionary.handover.items}</FormSectionTitle>
          <div className='flex flex-col gap-3'>
            {outstandingItems
              .filter(item => item.outstanding > 0)
              .map(item => (
                <div
                  key={item.id}
                  className='grid grid-cols-12 items-center gap-3 rounded-xl border border-divider/70 p-3'
                >
                  <div className='col-span-12 min-is-0 sm:col-span-7'>
                    <Typography className='truncate font-medium'>{item.item_name}</Typography>
                    <Typography variant='caption' color='text.secondary'>
                      {item.sku_code} · {dictionary.handover.remainingQuantity.replace('{quantity}', item.outstanding)}
                    </Typography>
                  </div>
                  <CustomTextField
                    className='col-span-12 sm:col-span-5'
                    disabled={saving}
                    inputProps={{ min: 0, max: item.outstanding, step: 1, inputMode: 'numeric' }}
                    label={dictionary.handover.returnQuantity}
                    type='number'
                    value={quantities[item.id] || '0'}
                    onChange={event => setQuantities(current => ({ ...current, [item.id]: event.target.value }))}
                  />
                </div>
              ))}
          </div>
          <FormSectionTitle>{dictionary.handover.returnReason}</FormSectionTitle>
          <CustomTextField
            required
            multiline
            minRows={3}
            disabled={saving}
            label={dictionary.handover.returnReason}
            helperText={dictionary.handover.returnReasonHint}
            value={notes}
            onChange={event => setNotes(event.target.value)}
          />
        </FormSectionCards>
      </div>
      <DialogActions className='gap-2 border-bs border-divider px-5 py-4'>
        <Button variant='tonal' color='secondary' disabled={saving} onClick={onClose}>
          {dictionary.actions.cancel}
        </Button>
        <Button
          variant='contained'
          disabled={saving}
          startIcon={<i className='tabler-package-export' />}
          onClick={submit}
        >
          <LoadingButtonContent loading={saving} loadingLabel={dictionary.actions.saving}>
            {dictionary.handover.confirmReturn}
          </LoadingButtonContent>
        </Button>
      </DialogActions>
    </FormModal>
  )
}

export default AssetHandoverReturnDialog
