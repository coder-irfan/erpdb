'use client'

import Button from '@mui/material/Button'
import Chip from '@mui/material/Chip'
import Typography from '@mui/material/Typography'

import DetailDialog from '@/components/dialogs/DetailDialog'
import { formatDisplayDate } from '@/utils/afghanDate'

const AssetHandoverDetailDialog = ({ open, handover, locale, dictionary, canPrint, onClose, onPrint }) => {
  if (!handover) return null

  return (
    <DetailDialog
      open={open}
      onClose={onClose}
      title={handover.handover_number}
      subtitle={`${dictionary.handover.issuedTo}: ${handover.staff?.full_name || '—'}`}
      headerAvatar={
        <span className='flex size-11 shrink-0 items-center justify-center rounded-xl bg-primaryLighter text-primary'>
          <i className='tabler-file-certificate text-2xl' />
        </span>
      }
      headerAction={
        canPrint ? (
          <Button variant='contained' startIcon={<i className='tabler-printer' />} onClick={onPrint}>
            {dictionary.actions.printHandover}
          </Button>
        ) : null
      }
    >
      <div className='flex flex-col gap-5'>
        <div className='grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4'>
          <Info label={dictionary.handover.issuedTo} value={handover.staff?.full_name} />
          <Info label={dictionary.handover.issuedDate} value={formatDisplayDate(handover.issued_at, locale)} />
          <Info label={dictionary.handover.issuedBy} value={handover.created_by_user?.name} />
          <Info label={dictionary.handover.itemCount} value={handover.items?.length || 0} />
        </div>
        <section className='overflow-hidden rounded-xl border border-divider/70'>
          <div className='border-be border-divider bg-actionHover/30 px-4 py-3'>
            <Typography variant='subtitle2'>{dictionary.handover.items}</Typography>
          </div>
          <div className='divide-y divide-divider'>
            {(handover.items || []).map(item => (
              <div key={item.id} className='flex flex-wrap items-center justify-between gap-3 px-4 py-3'>
                <div className='min-w-0'>
                  <Typography className='font-medium'>{item.item_name}</Typography>
                  <Typography variant='caption' color='text.secondary'>
                    {[item.sku_code, item.asset_tag].filter(Boolean).join(' · ') || '—'}
                  </Typography>
                </div>
                <div className='flex items-center gap-2'>
                  <Chip
                    size='small'
                    variant='tonal'
                    color='secondary'
                    label={dictionary.handover.conditions[item.condition]}
                  />
                  <Chip size='small' variant='tonal' color='primary' label={item.quantity} />
                </div>
              </div>
            ))}
          </div>
        </section>
        {handover.notes && (
          <section className='rounded-xl border border-divider/70 bg-actionHover/25 p-4'>
            <Typography variant='subtitle2'>{dictionary.handover.notes}</Typography>
            <Typography className='mt-2 whitespace-pre-wrap' color='text.secondary'>
              {handover.notes}
            </Typography>
          </section>
        )}
      </div>
    </DetailDialog>
  )
}

const Info = ({ label, value }) => (
  <div className='rounded-lg border border-divider/70 bg-backgroundDefault/40 p-3'>
    <Typography variant='caption' color='text.secondary'>
      {label}
    </Typography>
    <Typography className='mt-1 break-words font-medium'>{value || '—'}</Typography>
  </div>
)

export default AssetHandoverDetailDialog
