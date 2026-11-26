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
        </div>
        <IconButton aria-label={dictionary.actions.cancel} disabled={saving} onClick={onClose}>
          <i className='tabler-x' />
        </IconButton>
      </div>
      <div className='form-surface-scroll flex flex-1 flex-col gap-5 p-5'>
        <FormSectionCards labels={[dictionary.handover.items]}>
          <FormSectionTitle>{dictionary.handover.items}</FormSectionTitle>
          <div className='col-span-12 flex flex-col gap-4'>
            {outstandingItems
              .filter(item => item.outstanding > 0)
              .map(item => (
                <div
                  key={item.id}
                  className='col-span-12 grid grid-cols-12 gap-3 rounded-xl border border-divider/70 p-3 sm:p-4'
                >
                  <div className='col-span-12 min-is-0 rounded-lg border border-divider bg-actionHover/60 p-3'>
                    <Typography className='truncate font-medium'>{item.item_name}</Typography>
                    <Typography variant='caption' color='text.secondary'>
                      {[item.sku_code, item.asset_tag, dictionary.handover.remainingQuantity.replace('{quantity}', item.outstanding)]
                        .filter(Boolean)
                        .join(' · ')}
                    </Typography>
                  </div>
                  <CustomTextField
                    className='col-span-12'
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
          <CustomTextField
            className='col-span-12'
            required
            multiline
            minRows={3}
            disabled={saving}
            label={dictionary.handover.returnReason}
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
