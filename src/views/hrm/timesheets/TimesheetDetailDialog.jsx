'use client'

import Chip from '@mui/material/Chip'
import Typography from '@mui/material/Typography'

import DetailDialog from '@/components/dialogs/DetailDialog'
import QuickContact from '@/components/common/QuickContact'
import UserAvatar from '@/components/common/UserAvatar'
import { formatMetadata } from '@/utils/formatMetadata'
import { formatStatusLabel } from '@/utils/formatStatusLabel'
import { formatAttendanceLateness } from '@/utils/attendanceLateness'

const Item = ({ label, value }) => (
  <div className='rounded-lg border border-divider/70 bg-backgroundDefault/40 p-3'>
    <Typography variant='caption' color='text.secondary' className='text-xs'>
      {label}
    </Typography>
    <Typography className='mt-1 break-words text-sm font-medium sm:text-base'>{value || '—'}</Typography>
  </div>
)

const TimesheetDetailDialog = ({ record, open, dictionary, workStartTime, onClose }) => {
  if (!record) return null

  return (
    <DetailDialog
      open={open}
      onClose={onClose}
      title={record.staff.full_name}
      subtitle={record.staff.position || record.staff.email}
      headerAvatar={<UserAvatar user={record.staff} size={48} />}
    >
      <div className='flex flex-col gap-5 sm:gap-6'>
        <Chip
          className='w-fit'
          size='small'
          variant='tonal'
          color={{ PRESENT: 'success', ABSENT: 'error', LEAVE: 'info' }[record.status]}
          label={formatStatusLabel(record.status, dictionary.status[record.status])}
        />
        <div className='grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3'>
          <Item label={dictionary.fields.date} value={record.date} />
          <Item label={dictionary.fields.checkIn} value={record.check_in_time} />
          <Item label={dictionary.fields.checkOut} value={record.check_out_time} />
          <Item
            label={dictionary.fields.hours}
            value={record.hours_worked ? `${Number(record.hours_worked).toFixed(2)} ${dictionary.hoursShort}` : '—'}
          />
          <Item
            label={dictionary.fields.late}
            value={formatAttendanceLateness(record.check_in_time, workStartTime, dictionary.lateness)}
          />
          <Item label={dictionary.fields.email} value={<QuickContact email={record.staff.email}>{record.staff.email}</QuickContact>} />
        </div>
        <section className='rounded-lg bg-actionHover p-4'>
          <Typography variant='subtitle2'>{dictionary.fields.notes}</Typography>
          <Typography color='text.secondary' className='mt-2 whitespace-pre-wrap text-sm'>
            {formatMetadata(record.notes) || '—'}
          </Typography>
        </section>
      </div>
    </DetailDialog>
  )
}

export default TimesheetDetailDialog
