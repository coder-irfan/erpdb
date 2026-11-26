'use client'

import { useEffect, useMemo, useRef, useState } from 'react'

import Button from '@mui/material/Button'
import DialogActions from '@mui/material/DialogActions'
import IconButton from '@mui/material/IconButton'
import MenuItem from '@mui/material/MenuItem'
import Typography from '@mui/material/Typography'
import { toast } from 'sonner'

import CustomTextField from '@core/components/mui/TextField'
import FormModal from '@/components/dialogs/FormModal'
import FormSectionCards, { FormSectionTitle } from '@/components/forms/FormSectionCards'
import LoadingButtonContent from '@/components/LoadingButtonContent'
import SearchableSelect from '@/components/ui/SearchableSelect'

const CONDITIONS = ['NEW', 'GOOD', 'FAIR']

const emptyOptions = { staff: [], items: [] }

const AssetHandoverDialog = ({ open, handover, locale, dictionary, onClose, onCreated }) => {
  const lineId = useRef(0)
  const nextLine = () => ({ key: ++lineId.current, inventory_id: '', quantity: '1', condition: 'GOOD' })
  const [options, setOptions] = useState(emptyOptions)
  const [staffId, setStaffId] = useState('')
  const [notes, setNotes] = useState('')
  const [lines, setLines] = useState([])
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!open) return undefined

    const controller = new AbortController()

    setStaffId(handover?.staff?.id || '')
    setNotes(handover?.notes || '')
    setLines(
      handover?.items?.map(item => ({
        key: ++lineId.current,
        inventory_id: item.inventory_id,
        quantity: String(item.quantity),
        condition: item.condition
      })) || [nextLine()]
    )
    setError('')
    setLoading(true)

    fetch(`/api/finance/inventory/handovers/options?locale=${locale}`, {
      cache: 'no-store',
      signal: controller.signal
    })
      .then(response => response.json().then(result => ({ response, result })))
      .then(({ response, result }) => {
        if (!response.ok || !result.success)
          throw new Error(result.error || dictionary.handover.messages.optionsLoadFailed)

        setOptions({ staff: result.data.staff || [], items: result.data.items || [] })
      })
      .catch(fetchError => {
        if (fetchError.name !== 'AbortError') {
          setError(fetchError.message || dictionary.handover.messages.optionsLoadFailed)
          setOptions(emptyOptions)
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false)
      })

    return () => controller.abort()
  }, [dictionary.handover.messages.optionsLoadFailed, handover, locale, open])

  const selectedInventoryIds = useMemo(() => new Set(lines.map(line => line.inventory_id).filter(Boolean)), [lines])

  const updateLine = (key, field, value) => {
    setLines(current => current.map(line => (line.key === key ? { ...line, [field]: value } : line)))
    setError('')
  }

  const selectedItem = inventoryId => options.items.find(item => item.id === inventoryId)

  const submit = async () => {
    if (!staffId) return setError(dictionary.adjust.staffRequired)

    if (handover) {
      setSaving(true)

      const response = await fetch(`/api/finance/inventory/handovers/${handover.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ locale, staff_id: staffId, notes })
      })

      const result = await response.json()

      setSaving(false)
      if (!response.ok || !result.success) return setError(result.error || dictionary.handover.messages.operationFailed)
      toast.success(result.message)

      return onCreated(result.data)
    }

    if (!lines.length || lines.some(line => !line.inventory_id))
      return setError(dictionary.validation.handoverItemsRequired)

    for (const line of lines) {
      const quantity = Number(line.quantity)
      const item = selectedItem(line.inventory_id)

      if (
        !/^[1-9]\d*$/.test(line.quantity) ||
        !Number.isSafeInteger(quantity) ||
        !item ||
        quantity > item.quantity_in_stock
      ) {
        return setError(dictionary.handover.messages.stockChanged)
      }
    }

    setSaving(true)
    setError('')

    try {
      const response = await fetch('/api/finance/inventory/handovers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          locale,
          staff_id: staffId,
          notes,
          items: lines.map(({ inventory_id, quantity, condition }) => ({
            inventory_id,
            quantity,
            condition,
            notes: ''
          }))
        })
      })

      const result = await response.json()

      if (!response.ok || !result.success) {
        setError(result.error || dictionary.handover.messages.operationFailed)

        return
      }

      toast.success(result.message)
      onCreated(result.data)
    } catch {
      setError(dictionary.handover.messages.operationFailed)
    } finally {
      setSaving(false)
    }
  }

  const close = () => {
    if (!saving) onClose()
  }

  return (
    <FormModal open={open} onClose={close} size='4xl' aria-labelledby='asset-handover-title'>
      <div className='flex items-start justify-between gap-4 border-be border-divider px-5 py-4 sm:px-6'>
        <div className='flex min-w-0 items-center gap-3'>
          <div className='min-w-0'>
            <Typography id='asset-handover-title' variant='h5'>
              {dictionary.handover.formTitle}
            </Typography>
          </div>
        </div>
        <IconButton aria-label={dictionary.actions.cancel} disabled={saving} onClick={close}>
          <i className='tabler-x' />
        </IconButton>
      </div>

      <div className='form-surface-scroll flex flex-1 flex-col gap-5 p-5 sm:p-6'>
        <FormSectionCards labels={[dictionary.handover.recipient, dictionary.handover.items]}>
          <FormSectionTitle>{dictionary.handover.recipient}</FormSectionTitle>
          <section className='col-span-12 grid grid-cols-12 gap-3'>
            <div className='col-span-12 md:col-span-6'>
              <SearchableSelect
                disabled={loading || saving}
                getOptionLabel={staff => `${staff.full_name} · ${staff.position || dictionary.adjust.staff}`}
                label={dictionary.handover.recipient}
                loading={loading}
                noOptionsText={dictionary.handover.empty.title}
                options={options.staff}
                required
                value={staffId}
                onChange={value => {
                  setStaffId(value)
                  setError('')
                }}
              />
            </div>
            <CustomTextField
              className='col-span-12 md:col-span-6'
              disabled={saving}
              label={dictionary.handover.notes}
              placeholder={dictionary.handover.notesPlaceholder}
              value={notes}
              onChange={event => {
                setNotes(event.target.value)
                setError('')
              }}
            />
          </section>

          <FormSectionTitle>{dictionary.handover.items}</FormSectionTitle>
          <section>
            <div className='mb-3 flex flex-wrap items-center justify-between gap-3'>
              <div>
                <Typography variant='subtitle1' className='font-semibold'>
                  {dictionary.handover.items}
                </Typography>
              </div>
              <Button
                variant='tonal'
                color='primary'
                size='small'
                disabled={saving || Boolean(handover) || lines.length >= 10}
                startIcon={<i className='tabler-plus' />}
                onClick={() => setLines(current => [...current, nextLine()])}
              >
                {dictionary.handover.addItem}
              </Button>
            </div>

            <div className='flex flex-col gap-3'>
              {lines.map((line, index) => {
                const item = selectedItem(line.inventory_id)
                const quantity = Number(line.quantity) || 0

                const quantityError =
                  item && quantity > item.quantity_in_stock ? dictionary.handover.messages.stockChanged : ''

                return (
                  <article key={line.key} className='rounded-xl border border-divider/70 p-4'>
                    <div className='mb-3 flex items-center justify-between gap-3'>
                      <Typography variant='subtitle2'>
                        {dictionary.handover.item} {index + 1}
                      </Typography>
                      <IconButton
                        aria-label={dictionary.handover.removeItem}
                        color='error'
                        size='small'
                        disabled={saving || lines.length === 1}
                        onClick={() => setLines(current => current.filter(entry => entry.key !== line.key))}
                      >
                        <i className='tabler-trash' />
                      </IconButton>
                    </div>
                    <div className='grid grid-cols-12 gap-3'>
                      <div className='col-span-12 md:col-span-6'>
                        <SearchableSelect
                          disabled={loading || saving || Boolean(handover)}
                          getOptionDisabled={option =>
                            option.id !== line.inventory_id && selectedInventoryIds.has(option.id)
                          }
                          getOptionLabel={option =>
                            `${option.sku_code} · ${option.name} (${dictionary.handover.available.replace('{quantity}', option.quantity_in_stock)})`
                          }
                          label={dictionary.handover.item}
                          noOptionsText={dictionary.handover.empty.title}
                          options={options.items}
                          required
                          value={line.inventory_id}
                          onChange={value => updateLine(line.key, 'inventory_id', value)}
                        />
                      </div>
                      <div className='col-span-6 md:col-span-3'>
                        <CustomTextField
                          disabled={saving || Boolean(handover)}
                          error={Boolean(quantityError)}
                          helperText={
                            quantityError ||
                            (item ? dictionary.handover.available.replace('{quantity}', item.quantity_in_stock) : '')
                          }
                          inputProps={{ inputMode: 'numeric', pattern: '[1-9][0-9]*' }}
                          label={dictionary.handover.quantity}
                          required
                          value={line.quantity}
                          onChange={event => {
                            const value = event.target.value

                            if (value === '' || /^\d+$/.test(value)) updateLine(line.key, 'quantity', value)
                          }}
                        />
                      </div>
                      <div className='col-span-12 md:col-span-3'>
                        <CustomTextField
                          select
                          disabled={saving || Boolean(handover)}
                          label={dictionary.handover.condition}
                          value={line.condition}
                          onChange={event => updateLine(line.key, 'condition', event.target.value)}
                        >
                          {CONDITIONS.map(condition => (
                            <MenuItem key={condition} value={condition}>
                              {dictionary.handover.conditions[condition]}
                            </MenuItem>
                          ))}
                        </CustomTextField>
                      </div>
                    </div>
                  </article>
                )
              })}
            </div>
          </section>
        </FormSectionCards>
        {error && <Typography color='error'>{error}</Typography>}
      </div>

      <DialogActions className='gap-2 border-bs border-divider px-5 py-4 sm:px-6'>
        <Button variant='tonal' color='secondary' disabled={saving} onClick={close}>
          {dictionary.actions.cancel}
        </Button>
        <Button
          variant='contained'
          disabled={saving || loading}
          startIcon={<i className='tabler-printer' />}
          onClick={submit}
        >
          <LoadingButtonContent loading={saving} loadingLabel={dictionary.actions.saving}>
            {dictionary.handover.createAndPrint}
          </LoadingButtonContent>
        </Button>
      </DialogActions>
    </FormModal>
  )
}

export default AssetHandoverDialog
