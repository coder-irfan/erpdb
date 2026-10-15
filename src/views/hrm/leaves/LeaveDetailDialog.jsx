'use client'

import Chip from '@mui/material/Chip'
import Typography from '@mui/material/Typography'

import DetailDialog from '@/components/dialogs/DetailDialog'
import UserAvatar from '@/components/common/UserAvatar'
import { formatMetadata } from '@/utils/formatMetadata'
import { formatStatusLabel } from '@/utils/formatStatusLabel'

const localeMap = { en: 'en-US', fa: 'fa-AF', ps: 'ps-AF' }
const date = (value, locale) => value ? new Intl.DateTimeFormat(localeMap[locale] || 'en-US', { dateStyle: 'medium', timeZone: 'UTC' }).format(new Date(`${value}T00:00:00.000Z`)) : '—'
const Item = ({ label, value }) => <div className='rounded-lg border border-divider/70 bg-backgroundDefault/40 p-3'><Typography variant='caption' color='text.secondary' className='text-xs'>{label}</Typography><Typography className='mt-1 break-words text-sm font-medium sm:text-base'>{value || '—'}</Typography></div>

const LeaveDetailDialog = ({ leave, open, locale, dictionary, onClose }) => {
  if (!leave) return null

  return <DetailDialog open={open} onClose={onClose} title={leave.staff.full_name} subtitle={leave.leave_type.label} headerAvatar={<UserAvatar user={leave.staff} size={48} />}>
    <div className='flex flex-col gap-5 sm:gap-6'>
      <Chip className='w-fit' size='small' variant='tonal' color={{ APPROVED: 'success', REJECTED: 'error', PENDING: 'warning', EXPIRED: 'secondary', CANCELLED: 'secondary' }[leave.status.value] || 'default'} label={formatStatusLabel(leave.status.value, leave.status.value === 'EXPIRED' ? dictionary.leaveExpiry.status : leave.status.value === 'CANCELLED' ? dictionary.leaveCancellation.status : dictionary.status[leave.status.value] || leave.status.label)} />
      <div className='grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3'>
        <Item label={dictionary.fields.leaveType} value={leave.leave_type.label} />
        <Item label={dictionary.fields.startDate} value={date(leave.start_date, locale)} />
        <Item label={dictionary.fields.endDate} value={date(leave.end_date, locale)} />
        <Item label={dictionary.table.duration} value={dictionary.table.days.replace('{count}', leave.total_days)} />
        <Item label={dictionary.fields.paidLeaveLabel} value={leave.is_paid ? dictionary.common.yes : dictionary.common.no} />
        <Item label={dictionary.table.approvedBy} value={leave.approved_by?.full_name} />
      </div>
      <section className='rounded-lg bg-actionHover p-4'><Typography variant='subtitle2'>{dictionary.table.reason}</Typography><Typography color='text.secondary' className='mt-2 whitespace-pre-wrap text-sm'>{formatMetadata(leave.reason) || '—'}</Typography></section>
    </div>
  </DetailDialog>
}

export default LeaveDetailDialog
