'use client'

import { useEffect, useMemo, useState } from 'react'

import Alert from '@mui/material/Alert'
import Button from '@mui/material/Button'
import Dialog from '@mui/material/Dialog'
import DialogActions from '@mui/material/DialogActions'
import DialogContent from '@mui/material/DialogContent'
import DialogTitle from '@mui/material/DialogTitle'
import Divider from '@mui/material/Divider'
import MenuItem from '@mui/material/MenuItem'
import Typography from '@mui/material/Typography'
import { toast } from 'sonner'

import CustomTextField from '@core/components/mui/TextField'
import LoadingButtonContent from '@/components/LoadingButtonContent'
import SearchableSelect from '@/components/ui/SearchableSelect'

const STOCK_COUNT_REASONS = ['PHYSICAL_AUDIT_DISCREPANCY', 'DAMAGED', 'LOST']

const InventoryStockCountDialog = ({
  open,
  item,
  options,
  locale,
  dictionary,
  canAllocateExpense,
  onClose,
  onSaved
}) => {
  const [countedQuantity, setCountedQuantity] = useState('')
  const [reason, setReason] = useState('PHYSICAL_AUDIT_DISCREPANCY')
  const [notes, setNotes] = useState('')
  const [expenseTypeId, setExpenseTypeId] = useState('')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  const expectedQuantity = Number(item?.quantity_in_stock || 0)
  const difference = useMemo(() => Number(countedQuantity || 0) - expectedQuantity, [countedQuantity, expectedQuantity])
  const availableReasons = difference > 0 ? ['PHYSICAL_AUDIT_DISCREPANCY'] : STOCK_COUNT_REASONS
  const differenceTone = difference < 0 ? 'text-error' : difference > 0 ? 'text-success' : 'text-textPrimary'

  useEffect(() => {
    if (!open) return

    setCountedQuantity(String(item?.quantity_in_stock ?? 0))
    setReason('PHYSICAL_AUDIT_DISCREPANCY')
    setNotes('')
    setExpenseTypeId(options.expenseTypes?.find(option => option.is_default)?.id || options.expenseTypes?.[0]?.id || '')
    setError('')
  }, [item, open, options.expenseTypes])

  useEffect(() => {
    if (difference > 0 && reason !== 'PHYSICAL_AUDIT_DISCREPANCY') {
      setReason('PHYSICAL_AUDIT_DISCREPANCY')
    }
  }, [difference, reason])

  const submit = async () => {
    if (!/^\d+$/.test(countedQuantity) || !Number.isSafeInteger(Number(countedQuantity))) {
      return setError(dictionary.validation.quantityInvalid)
    }

    if (difference < 0 && !canAllocateExpense) {
      return setError(dictionary.messages.expenseAllocationForbidden)
    }

    if (difference < 0 && !expenseTypeId) {
      return setError(dictionary.validation.expenseAllocationInvalid)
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
          expense_type_id: difference < 0 ? expenseTypeId : '',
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
      PaperProps={{ className: 'form-dialog-paper w-[calc(100%-32px)] max-w-[560px]' }}
    >
      <DialogTitle className='flex items-start gap-3 px-5 py-4 sm:px-6'>
        <span className='flex size-10 shrink-0 items-center justify-center rounded-xl bg-primaryLighter text-primary'>
          <i className='tabler-clipboard-check text-xl' />
        </span>
        <span className='min-is-0'>
          <Typography variant='h5'>{dictionary.stockCount.title}</Typography>
          <Typography variant='body2' color='text.secondary' className='mt-1'>
            {item?.sku_code} · {item?.name}
          </Typography>
        </span>
      </DialogTitle>
      <DialogContent dividers className='flex flex-col gap-5 px-5 py-5 sm:px-6'>
        <Typography variant='body2' color='text.secondary'>
          {dictionary.stockCount.description}
        </Typography>

        <div className='grid grid-cols-3 gap-2 rounded-xl border border-divider bg-actionHover/60 p-3 sm:gap-3 sm:p-4'>
          <div className='min-is-0 rounded-lg bg-backgroundPaper p-3'>
            <Typography variant='caption' color='text.secondary' className='block truncate'>
              {dictionary.stockCount.expected}
            </Typography>
            <Typography variant='h5' className='mt-1 font-semibold'>
              {expectedQuantity}
            </Typography>
          </div>
          <div className='min-is-0 rounded-lg bg-backgroundPaper p-3'>
            <Typography variant='caption' color='text.secondary' className='block truncate'>
              {dictionary.stockCount.counted}
            </Typography>
            <Typography variant='h5' className='mt-1 font-semibold'>
              {countedQuantity || 0}
            </Typography>
          </div>
          <div className='min-is-0 rounded-lg bg-backgroundPaper p-3'>
            <Typography variant='caption' color='text.secondary' className='block truncate'>
              {dictionary.stockCount.difference}
            </Typography>
            <Typography variant='h5' className={`mt-1 font-semibold ${differenceTone}`}>
              {difference > 0 ? '+' : ''}
              {difference}
            </Typography>
          </div>
        </div>

        {error && <Alert severity='error'>{error}</Alert>}

        <div className='grid grid-cols-1 gap-4 sm:grid-cols-2'>
          <CustomTextField
            autoFocus
            fullWidth
            type='text'
            label={dictionary.stockCount.counted}
            value={countedQuantity}
            onChange={event => {
              if (event.target.value === '' || /^\d+$/.test(event.target.value)) {
                setCountedQuantity(event.target.value)
                setError('')
              }
            }}
            inputProps={{ inputMode: 'numeric', pattern: '[0-9]*' }}
          />
          <CustomTextField
            select
            fullWidth
            label={dictionary.adjust.reason}
            value={reason}
            onChange={event => {
              setReason(event.target.value)
              setError('')
            }}
          >
            {availableReasons.map(value => (
              <MenuItem key={value} value={value}>
                {dictionary.stockCount.reasons[value]}
              </MenuItem>
            ))}
          </CustomTextField>
        </div>

        {difference < 0 && (
          <div className='rounded-xl border border-warning/30 bg-secondaryLighter/40 p-4'>
            <Typography variant='subtitle2' className='mb-3'>
              {dictionary.adjust.expenseType}
            </Typography>
            <SearchableSelect
              getOptionLabel={option => option.label}
              label={dictionary.adjust.expenseType}
              options={options.expenseTypes || []}
              required
              value={expenseTypeId}
              onChange={value => {
                setExpenseTypeId(value)
                setError('')
              }}
            />
          </div>
        )}

        <Divider />
        <CustomTextField
          fullWidth
          multiline
          minRows={3}
          label={dictionary.adjust.notes}
          value={notes}
          onChange={event => setNotes(event.target.value)}
        />
      </DialogContent>
      <DialogActions className='gap-2 px-5 py-4 sm:px-6'>
        <Button variant='tonal' color='secondary' disabled={saving} onClick={onClose}>
          {dictionary.actions.cancel}
        </Button>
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
