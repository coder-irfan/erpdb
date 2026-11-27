'use client'

import Chip from '@mui/material/Chip'
import Typography from '@mui/material/Typography'

import DetailDialog from '@/components/dialogs/DetailDialog'
import DualCurrencyAmount from '@/components/currency/DualCurrencyAmount'
import PhoneNumber from '@/components/common/PhoneNumber'
import QuickContact from '@/components/common/QuickContact'
import { hasAgencyServices } from '@/libs/appMode'
import UserAvatar from '@/components/common/UserAvatar'
import { formatMetadata } from '@/utils/formatMetadata'

const COLOR_MAP = {
  primary: 'primary',
  success: 'success',
  warning: 'warning',
  error: 'error',
  info: 'info',
  secondary: 'secondary'
}

const localeMap = { en: 'en-US', fa: 'fa-AF', ps: 'ps-AF' }

const date = (value, locale) =>
  value ? new Intl.DateTimeFormat(localeMap[locale] || 'en-US', { dateStyle: 'medium' }).format(new Date(value)) : '—'

const LEGACY_STATUS_VALUES = {
  New: 'NEW',
  Contacted: 'CONTACTED',
  'Proposal Sent': 'PROPOSAL_SENT',
  Won: 'WON',
  Lost: 'LOST',
  جدید: 'NEW',
  'تماس گرفته شده': 'CONTACTED',
  'پیشنهاد ارسال شده': 'PROPOSAL_SENT',
  موفق: 'WON',
  ناموفق: 'LOST',
  نوی: 'NEW',
  'اړیکه نیول شوې': 'CONTACTED',
  'وړاندیز لېږل شوی': 'PROPOSAL_SENT',
  بریالی: 'WON',
  'له لاسه وتلی': 'LOST'
}

const activityTypeLabel = (activityType, dictionary) =>
  dictionary.activity.types?.[activityType] ||
  String(activityType || '')
    .toLowerCase()
    .replaceAll('_', ' ')

const activityTitle = (activity, dictionary) => {
  const encodedStatus = /^LEAD_STATUS_CHANGED:([A-Z_]+)$/.exec(activity.title || '')?.[1]

  const legacyStatus = [/^Status changed to (.+)$/i, /^وضعیت به (.+) تغییر کرد$/, /^حالت (.+) ته بدل شو$/]
    .map(pattern => pattern.exec(activity.title || '')?.[1])
    .find(Boolean)

  const statusValue = encodedStatus || LEGACY_STATUS_VALUES[legacyStatus]

  if (!statusValue) return activity.title

  return (dictionary.activities.statusChanged || activity.title).replace(
    '{status}',
    dictionary.statuses?.[statusValue] || legacyStatus || statusValue
  )
}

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

const LeadDetailDialog = ({ lead, open, locale, currencyCode, dictionary, canReadActivities, onClose }) => {
  if (!lead) return null

  return (
    <DetailDialog
      open={open}
      onClose={onClose}
      title={lead.title}
      subtitle={lead.company_name || lead.contact_name}
      headerAvatar={<UserAvatar user={{ name: lead.contact_name || lead.title }} size={56} />}
    >
      <div className='flex flex-col gap-5 sm:gap-6'>
        <div className='flex flex-wrap gap-2'>
          <Chip
            size='small'
            variant='tonal'
            color={COLOR_MAP[lead.status?.color_code] || 'secondary'}
            label={dictionary.statuses?.[lead.status?.value] || lead.status?.label}
          />
          <Chip
            size='small'
            variant='tonal'
            color={COLOR_MAP[lead.source?.color_code] || 'primary'}
            label={lead.source?.label}
          />
          {lead.client_id && (
            <Chip
              size='small'
              variant='tonal'
              color='success'
              icon={<i className='tabler-user-check' />}
              label={dictionary.activities.converted}
            />
          )}
          {hasAgencyServices() && lead.service_type && (
            <Chip
              size='small'
              variant='tonal'
              color='info'
              icon={<i className='tabler-briefcase' />}
              label={lead.service_type.label}
            />
          )}
        </div>
        <section className='grid grid-cols-1 gap-2.5 rounded-2xl border border-divider/70 bg-backgroundPaper p-3.5 shadow-sm sm:grid-cols-2 sm:gap-3 sm:p-5 lg:grid-cols-3'>
          <Item label={dictionary.fields.contact} value={lead.contact_name} />
          <Item label={dictionary.fields.email} value={<QuickContact email={lead.email}>{lead.email}</QuickContact>} />
          <Item label={dictionary.fields.phone} value={<PhoneNumber value={lead.phone} />} />
          <Item
            label={dictionary.fields.value}
            value={
              <DualCurrencyAmount
                showConversion
                amount={lead.estimated_value}
                amountBase={lead.amount_base}
                currency={lead.currency || currencyCode}
                exchangeRate={lead.exchange_rate}
                locale={locale}
              />
            }
          />
          <Item label={dictionary.fields.assigned} value={lead.assigned_to?.full_name} />
          <Item label={dictionary.fields.followUp} value={date(lead.next_follow_up_date, locale)} />
        </section>
        <section className='rounded-2xl border border-divider/70 bg-backgroundPaper p-3.5 shadow-sm sm:p-5'>
          <Typography variant='subtitle2'>{dictionary.fields.notes}</Typography>
          <Typography color='text.secondary' className='mt-2 whitespace-pre-wrap text-sm'>
            {formatMetadata(lead.notes) || '—'}
          </Typography>
        </section>
        {canReadActivities && (
          <section className='rounded-2xl border border-divider/70 bg-backgroundPaper p-3.5 shadow-sm sm:p-5'>
            <Typography variant='subtitle2' className='mb-3'>
              {dictionary.activity.history}
            </Typography>
            {lead.activities?.length ? (
              <div className='flex flex-col gap-2'>
                {lead.activities.map(activity => (
                  <div key={activity.id} className='rounded-lg border border-divider/70 p-3'>
                    <div className='flex flex-wrap items-center justify-between gap-2'>
                      <Typography className='text-sm font-medium'>{activityTitle(activity, dictionary)}</Typography>
                      <Chip
                        size='small'
                        variant='tonal'
                        label={activityTypeLabel(activity.activity_type, dictionary)}
                      />
                      <Chip
                        size='small'
                        variant='tonal'
                        color={activity.is_completed ? 'success' : 'warning'}
                        label={activity.is_completed ? dictionary.activity.completed : dictionary.activity.pending}
                      />
                    </div>
                    <Typography color='text.secondary' className='mt-1 whitespace-pre-wrap text-sm'>
                      {formatMetadata(activity.description) || '—'}
                    </Typography>
                    <Typography variant='caption' color='text.secondary' className='mt-2 block'>
                      {date(activity.activity_date, locale)}
                      {activity.staff?.full_name ? ` • ${activity.staff.full_name}` : ''}
                    </Typography>
                  </div>
                ))}
              </div>
            ) : (
              <Typography color='text.secondary' className='text-sm'>
                {dictionary.activity.empty}
              </Typography>
            )}
          </section>
        )}
      </div>
    </DetailDialog>
  )
}

export default LeadDetailDialog
