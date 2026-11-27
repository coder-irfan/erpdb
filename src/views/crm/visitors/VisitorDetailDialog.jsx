'use client'

import Chip from '@mui/material/Chip'
import Typography from '@mui/material/Typography'

import DetailDialog from '@/components/dialogs/DetailDialog'
import PhoneNumber from '@/components/common/PhoneNumber'
import QuickContact from '@/components/common/QuickContact'
import { hasAgencyServices } from '@/libs/appMode'
import UserAvatar from '@/components/common/UserAvatar'
import { formatMetadata } from '@/utils/formatMetadata'
import { formatStatusLabel } from '@/utils/formatStatusLabel'

const localeMap = { en: 'en-US', fa: 'fa-AF', ps: 'ps-AF' }

const dateTime = (value, locale) =>
  value
    ? new Intl.DateTimeFormat(localeMap[locale] || 'en-US', { dateStyle: 'medium', timeStyle: 'short' }).format(
        new Date(value)
      )
    : '—'

const Item = ({ label, value }) => (
  <div className='min-is-0 rounded-xl border border-divider/70 bg-backgroundPaper px-3 py-2.5 sm:px-3.5 sm:py-3'>
    <Typography
      variant='caption'
      color='text.secondary'
      className='block text-[11px] font-semibold uppercase tracking-wide'
    >
      {label}
    </Typography>
    <Typography className='mt-1 break-words text-sm font-medium sm:text-base'>{value || '—'}</Typography>
  </div>
)

const VisitorDetailDialog = ({ visitor, open, locale, dictionary, purposeLabel, onClose }) => {
  if (!visitor) return null

  return (
    <DetailDialog
      open={open}
      onClose={onClose}
      title={visitor.full_name}
      subtitle={visitor.company_name || visitor.phone || visitor.email}
      headerAvatar={<UserAvatar user={visitor} size={56} />}
    >
      <div className='flex flex-col gap-5 sm:gap-6'>
        <div className='flex flex-wrap gap-2'>
          <Chip
            size='small'
            variant='tonal'
            color={visitor.status === 'CHECKED_IN' ? 'warning' : 'success'}
            label={formatStatusLabel(visitor.status, dictionary.status[visitor.status])}
          />
          {visitor.converted_lead && (
            <Chip
              size='small'
              variant='tonal'
              color='primary'
              icon={<i className='tabler-user-share' />}
              label={`${dictionary.status.CONVERTED}: ${visitor.converted_lead.title}`}
            />
          )}
        </div>
        <section className='grid grid-cols-1 gap-2.5 rounded-2xl border border-divider/70 bg-backgroundPaper p-3.5 shadow-sm sm:grid-cols-2 sm:gap-3 sm:p-5 lg:grid-cols-3'>
          <Item label={dictionary.fields.phone} value={<PhoneNumber value={visitor.phone} />} />
          <Item
            label={dictionary.fields.email}
            value={<QuickContact email={visitor.email}>{visitor.email}</QuickContact>}
          />
          <Item label={dictionary.fields.purpose} value={purposeLabel(visitor)} />
          {hasAgencyServices() && <Item label={dictionary.fields.service} value={visitor.service_type?.label} />}
          <Item label={dictionary.fields.host} value={visitor.host_staff?.full_name} />
          <Item label={dictionary.fields.checkedIn} value={dateTime(visitor.visited_at, locale)} />
          <Item label={dictionary.fields.checkedOut} value={dateTime(visitor.check_out_time, locale)} />
        </section>
        <section className='rounded-2xl border border-divider/70 bg-backgroundPaper p-3.5 shadow-sm sm:p-5'>
          <Typography variant='subtitle2'>{dictionary.fields.notes}</Typography>
          <Typography color='text.secondary' className='mt-2 whitespace-pre-wrap text-sm'>
            {formatMetadata(visitor.notes) || '—'}
          </Typography>
        </section>
      </div>
    </DetailDialog>
  )
}

export default VisitorDetailDialog
