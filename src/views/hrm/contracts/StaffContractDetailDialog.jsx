'use client'

import Button from '@mui/material/Button'
import Chip from '@mui/material/Chip'
import DialogActions from '@mui/material/DialogActions'
import Divider from '@mui/material/Divider'
import Typography from '@mui/material/Typography'

import UserAvatar from '@/components/common/UserAvatar'
import DetailDialog from '@/components/dialogs/DetailDialog'
import { formatCurrency } from '@/utils/formatCurrency'
import { formatStatusLabel } from '@/utils/formatStatusLabel'

const localeMap = { en: 'en-US', fa: 'fa-AF', ps: 'ps-AF' }
const STATUS_COLORS = { ACTIVE: 'success', EXPIRED: 'warning', TERMINATED: 'error', DRAFT: 'secondary' }

const formatDate = (value, locale) =>
  value ? new Intl.DateTimeFormat(localeMap[locale] || 'en-US', { dateStyle: 'medium' }).format(new Date(value)) : '—'

const DETAIL_TONES = {
  primary: 'border-primary/20 bg-primaryLighter text-primary',
  warning: 'border-warning/20 bg-secondaryLighter text-warning',
  info: 'border-info/20 bg-infoLighter text-info',
  success: 'border-success/20 bg-successLighter text-success'
}

const DetailItem = ({ label, value, icon, tone }) => (
  <div className={tone ? `rounded border p-4 ${DETAIL_TONES[tone]}` : 'rounded border border-divider p-4'}>
    <div className='flex items-center gap-1'>
      {icon && <i className={`${icon} text-xl`} />}
      <Typography variant='caption' color='text.secondary'>
        {label}
      </Typography>
    </div>
    <Typography className='mt-1' color='text.primary'>
      {value || '—'}
    </Typography>
  </div>
)

const StaffContractDetailDialog = ({ contract, open, locale, dictionary, onClose, onEdit }) => {
  if (!contract) return null

  return (
    <DetailDialog open={open} onClose={onClose} showHeader={false}>
      <div className='rounded-xl border border-divider/70 bg-actionHover p-4 sm:p-5'>
      <div className='flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between'>
        <div className='flex min-w-0 items-center gap-3'>
          <UserAvatar user={contract.staff} size={48} />
          <div>
            <Typography variant='h5'>{contract.staff.full_name}</Typography>
            <div className='mt-1 flex items-center gap-2 text-primary'>
              <i className='tabler-file-certificate' />
              <Typography color='primary.main' className='font-semibold'>
                {contract.contract_number}
              </Typography>
            </div>
          </div>
        </div>
        <div className='flex flex-wrap items-center gap-2 sm:justify-end'>
          {contract.remaining_days != null && (
            <Chip
              variant='tonal'
              color={contract.remaining_days < 0 ? 'error' : contract.remaining_days <= 30 ? 'warning' : 'info'}
              icon={<i className='tabler-calendar-time' />}
              label={
                contract.remaining_days < 0
                  ? `Expired ${Math.abs(contract.remaining_days)} days ago`
                  : `${contract.remaining_days} days remaining`
              }
            />
          )}
          <Chip
            variant='tonal'
            color={STATUS_COLORS[contract.status.value] || 'default'}
            label={formatStatusLabel(
              contract.status.value,
              dictionary.status[contract.status.value] || contract.status.label
            )}
          />
          <Button size='small' color='secondary' variant='tonal' onClick={onClose}>
            {dictionary.actions.close}
          </Button>
        </div>
      </div>
      </div>
      <div className='mt-5 flex flex-col gap-5 sm:mt-6 sm:gap-6'>
        <div className='grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4'>
          <DetailItem
            label={dictionary.fields.staffMember}
            value={contract.staff.full_name}
            icon='tabler-user'
            tone='primary'
          />
          <DetailItem
            label={dictionary.fields.position}
            value={contract.staff?.position}
            icon='tabler-briefcase'
            tone='warning'
          />
          <DetailItem
            label={dictionary.fields.contractType}
            value={contract.contract_type.label}
            icon='tabler-file-text'
            tone='info'
          />
          <DetailItem
            label={dictionary.fields.baseSalary}
            value={
              <span className='font-bold'>
                {formatCurrency(contract.staff.salary, locale, contract.staff.salary_currency || dictionary.currencyCode || 'AFN')}
              </span>
            }
             tone='success'
            icon='tabler-cash'
          />
          <DetailItem label={dictionary.fields.startDate} value={formatDate(contract.start_date, locale)} />
          <DetailItem label={dictionary.fields.endDate} value={formatDate(contract.end_date, locale)} />
          <DetailItem label={dictionary.fields.duration} value={contract.duration_label} />
          <DetailItem label={dictionary.fields.exchangeRate} value={contract.staff.salary_currency === 'USD' ? contract.staff.salary_exchange_rate : '1.0000'} />
        </div>
        <Divider />
        <section className='overflow-hidden rounded-2xl border border-divider/70 bg-backgroundPaper shadow-sm'>
          <div className='flex items-center gap-3 border-be border-divider/70 bg-actionHover px-4 py-3 sm:px-5 sm:py-4'>
            <span className='flex size-9 shrink-0 items-center justify-center rounded-lg bg-primaryLighter text-primary'>
              <i className='tabler-file-text text-xl' />
            </span>
            <div className='min-is-0'>
              <Typography variant='subtitle1' className='font-semibold'>
                {dictionary.details.documentSnapshot}
              </Typography>
              <Typography variant='caption' color='text.secondary'>
                {contract.contract_number}
              </Typography>
            </div>
          </div>
          <div
            className='policy-document-preview max-h-[48dvh] overflow-y-auto bg-backgroundPaper p-4 text-sm leading-7 sm:max-h-[52dvh] sm:p-6'
            dangerouslySetInnerHTML={{ __html: contract.content_html || `<p>${dictionary.details.noContent}</p>` }}
          />
        </section>
      </div>
      <DialogActions className='mt-2 border-bs border-divider px-0 pt-4 sm:px-1'>
        <Button variant='contained' startIcon={<i className='tabler-edit' />} onClick={() => onEdit(contract)}>
          {dictionary.actions.edit}
        </Button>
      </DialogActions>
    </DetailDialog>
  )
}

export default StaffContractDetailDialog
