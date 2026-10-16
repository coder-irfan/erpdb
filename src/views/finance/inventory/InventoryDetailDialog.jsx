'use client'

import { useEffect, useState } from 'react'

import Button from '@mui/material/Button'
import Chip from '@mui/material/Chip'
import DialogActions from '@mui/material/DialogActions'
import Typography from '@mui/material/Typography'

import DualCurrencyAmount from '@/components/currency/DualCurrencyAmount'
import DetailDialog from '@/components/dialogs/DetailDialog'
import { formatDisplayDate } from '@/utils/afghanDate'
import { formatCurrency } from '@/utils/formatCurrency'

const Item = ({ label, value }) => (
  <div className='rounded-lg border border-divider/70 bg-backgroundDefault/40 p-3'>
    <Typography variant='caption' color='text.secondary' className='text-xs'>
      {label}
    </Typography>
    <div className='mt-1 break-words text-sm font-medium sm:text-base'>{value || '—'}</div>
  </div>
)

const InventoryDetailDialog = ({ item, open, locale, dictionary, canViewMovements, canUpdate, onClose, onEdit }) => {
  const [movements, setMovements] = useState([])

  useEffect(() => {
    if (!open || !item?.id || !canViewMovements) return

    const controller = new AbortController()

    setMovements([])
    fetch(`/api/finance/inventory/${item.id}/movements?locale=${locale}&limit=100`, {
      cache: 'no-store',
      signal: controller.signal
    })
      .then(response => response.json())
      .then(result => {
        if (result.success) setMovements(result.data.movements || [])
      })
      .catch(() => {})

    return () => controller.abort()
  }, [canViewMovements, item?.id, locale, open])

  if (!item) return null

  const statusColor = item.stock_state === 'OUT_OF_STOCK' ? 'error' : item.stock_state === 'LOW_STOCK' ? 'warning' : 'success'

  const movementLabel = movement =>
    movement.movement_type === 'STOCK_COUNT_ADJUSTMENT'
      ? dictionary.stockCount.movement
      : movement.direction === 'IN'
        ? dictionary.adjust.stockIn
        : dictionary.adjust.stockOut

  const movementReason = movement =>
    dictionary.adjust.reasons[movement.reason] || dictionary.stockCount.reasons[movement.reason] || movement.source_vendor || '—'

  const movementNotes = movement =>
    movement.movement_type === 'STOCK_COUNT_ADJUSTMENT'
      ? `${dictionary.stockCount.expected}: ${movement.expected_quantity} · ${dictionary.stockCount.counted}: ${movement.counted_quantity}`
      : movement.notes || movement.reference_id || '—'

  return (
    <DetailDialog open={open} onClose={onClose} title={item.name} subtitle={item.sku_code}>
      <div className='flex flex-col gap-5 sm:gap-6'>
        <div className='flex flex-wrap gap-2'>
          <Chip
            size='small'
            variant='tonal'
            color={statusColor}
            label={dictionary.stockStatus[item.stock_state] || item.stock_state}
          />
          <Chip size='small' variant='tonal' color='secondary' label={item.category?.label} />
        </div>
        <div className='grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3'>
          <Item label={dictionary.fields.quantity} value={item.quantity_in_stock} />
          <Item label={dictionary.fields.reorderLevel} value={item.reorder_level} />
          <Item
            label={dictionary.fields.unitPrice}
            value={
              <DualCurrencyAmount
                showConversion
                amount={item.unit_price}
                amountBase={item.amount_base}
                currency={item.currency}
                exchangeRate={item.exchange_rate}
                locale={locale}
              />
            }
          />
          <Item
            label={dictionary.table.totalValue}
            value={
              <DualCurrencyAmount
                showConversion
                amount={item.total_value}
                amountBase={item.total_value_base}
                currency={item.currency}
                exchangeRate={item.exchange_rate}
                locale={locale}
              />
            }
          />
          <Item label={dictionary.fields.baseAmount} value={formatCurrency(item.unit_value_usd, locale, 'USD')} />
          <Item label={dictionary.audit.currencyRate} value={`${item.currency} / ${item.exchange_rate}`} />
        </div>
        {canViewMovements && (
          <section className='rounded-lg border border-divider/70 p-4'>
            <Typography variant='subtitle2' className='mb-3'>
              {dictionary.audit.title}
            </Typography>
            <div className='overflow-x-auto'>
              <table className='w-full min-w-[760px] text-sm'>
                <thead>
                  <tr className='border-be border-divider'>
                    <th className='p-2 text-start'>{dictionary.audit.date}</th>
                    <th className='p-2 text-start'>{dictionary.audit.movement}</th>
                    <th className='p-2 text-end'>{dictionary.audit.quantity}</th>
                    <th className='p-2 text-start'>{dictionary.audit.sourceReason}</th>
                    <th className='p-2 text-start'>{dictionary.audit.assignedStaff}</th>
                    <th className='p-2 text-start'>{dictionary.audit.notesReference}</th>
                    <th className='p-2 text-end'>{dictionary.audit.balance}</th>
                  </tr>
                </thead>
                <tbody>
                  {movements.length ? (
                    movements.map(movement => (
                      <tr key={movement.id} className='border-be border-divider'>
                        <td className='p-2'>{formatDisplayDate(movement.occurred_at, locale)}</td>
                        <td className='p-2'>{movementLabel(movement)}</td>
                        <td className={`p-2 text-end ${movement.direction === 'OUT' ? 'text-error' : 'text-success'}`}>
                          {movement.direction === 'OUT' ? '-' : '+'}
                          {movement.quantity}
                        </td>
                        <td className='p-2'>{movementReason(movement)}</td>
                        <td className='p-2'>{movement.assigned_staff?.full_name || '—'}</td>
                        <td className='p-2'>{movementNotes(movement)}</td>
                        <td className='p-2 text-end font-semibold'>{movement.quantity_after}</td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan='7' className='p-4 text-center text-textSecondary'>
                        {dictionary.audit.empty}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>
        )}
      </div>
      {canUpdate && (
        <DialogActions className='mt-2 p-4'>
          <Button
            className='detail-dialog-action'
            variant='contained'
            startIcon={<i className='tabler-edit' />}
            onClick={() => onEdit(item)}
          >
            {dictionary.actions.edit}
          </Button>
        </DialogActions>
      )}
    </DetailDialog>
  )
}

export default InventoryDetailDialog
