'use client'

import { useEffect, useMemo, useState } from 'react'

import Alert from '@mui/material/Alert'
import Button from '@mui/material/Button'
import Divider from '@mui/material/Divider'
import IconButton from '@mui/material/IconButton'
import Skeleton from '@mui/material/Skeleton'
import ToggleButton from '@mui/material/ToggleButton'
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup'
import Typography from '@mui/material/Typography'
import { toast } from 'sonner'

import CustomTextField from '@core/components/mui/TextField'
import LoadingButtonContent from '@/components/LoadingButtonContent'
import FormModal from '@/components/dialogs/FormModal'
import NativeDateTimeInput from '@/components/inputs/NativeDateTimeInput'
import UserAvatar from '@/components/common/UserAvatar'
import { EMPTY_TABLE_CELL } from '@/libs/tableCell'
import AttendanceVoidDialog from './AttendanceVoidDialog'

const getEntries = (attendanceStaff, defaultWorkHours) =>
  attendanceStaff.map(staff => ({
    staff_id: staff.id,
    full_name: staff.full_name,
    position: staff.position,
    profile_image: staff.profile_image,
    has_record: Boolean(staff.record),
    record_id: staff.record?.id,
    locked: Boolean(staff.record?.leave_request_id || staff.record?.leave_id),
    status: staff.record?.status || 'PRESENT',
    check_in_time: staff.record?.check_in_time || defaultWorkHours.start,
    check_out_time: staff.record?.check_out_time || defaultWorkHours.end,
    notes: staff.record?.notes || ''
  }))

const AttendanceDrawerSkeleton = ({ label, rows = 4 }) => (
  <div className='space-y-3' aria-busy='true' aria-label={label}>
    {Array.from({ length: rows }).map((_, index) => (
      <div key={index} className='rounded-xl border border-divider bg-backgroundPaper/70 p-4'>
        <div className='flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between'>
          <div className='flex items-center gap-3'>
            <Skeleton variant='circular' width={36} height={36} animation='wave' />
            <div>
              <Skeleton variant='text' width={150} height={24} animation='wave' />
              <Skeleton variant='text' width={100} height={18} animation='wave' />
            </div>
          </div>
          <Skeleton variant='rounded' width={210} height={34} animation='wave' />
        </div>
        <div className='mt-4 grid grid-cols-1 gap-3 border-bs border-divider pt-4 sm:grid-cols-2'>
          <Skeleton variant='rounded' height={40} animation='wave' />
          <Skeleton variant='rounded' height={40} animation='wave' />
        </div>
      </div>
    ))}
  </div>
)

const AttendanceDrawer = ({
  open,
  date,
  attendanceStaff = [],
  editingStaffId = null,
  defaultWorkHours,
  guard = {},
  loading = false,
  locale,
  dictionary,
  canVoid,
  onClose,
  onSaved
}) => {
  const [entries, setEntries] = useState([])
  const [search, setSearch] = useState('')
  const [saving, setSaving] = useState(false)
  const [voidTarget, setVoidTarget] = useState(null)

  const blockedMessage = guard.isFuture
    ? dictionary.messages.futureDateBlocked
    : guard.payrollLocked && !guard.payrollOverride
      ? dictionary.messages.payrollLocked
      : guard.nonWorkingReason === 'PUBLIC_HOLIDAY' && !guard.holidayOverride
        ? dictionary.messages.holidayAttendanceBlocked
        : ''

  useEffect(() => {
    if (!open) return

    const staffForForm = editingStaffId
      ? attendanceStaff.filter(staff => staff.id === editingStaffId)
      : attendanceStaff.filter(staff => !staff.record || staff.record.status?.startsWith('LEAVE'))

    setEntries(getEntries(staffForForm, defaultWorkHours))
    setSearch('')
    setSaving(false)
  }, [attendanceStaff, defaultWorkHours, editingStaffId, open])

  const visibleEntries = useMemo(() => {
    const query = search.trim().toLocaleLowerCase()

    if (!query) return entries

    return entries.filter(entry => `${entry.full_name} ${entry.position || ''}`.toLocaleLowerCase().includes(query))
  }, [entries, search])

  const editableEntries = entries.filter(entry => !entry.locked && ['PRESENT', 'ABSENT'].includes(entry.status))
  const controlsDisabled = saving || guard.blocked

  const attendanceComplete =
    !editingStaffId && attendanceStaff.length > 0 && attendanceStaff.every(staff => Boolean(staff.record))

  const showCompleteState = attendanceComplete && entries.length === 0

  const statusSummary = useMemo(
    () =>
      ['PRESENT', 'ABSENT', 'UNMARKED'].map(status => ({
        status,
        count: entries.filter(entry => entry.status === status).length
      })),
    [entries]
  )

  const updateEntry = (staffId, changes) => {
    setEntries(current => current.map(entry => (entry.staff_id === staffId ? { ...entry, ...changes } : entry)))
  }

  const changeStatus = (entry, status) => {
    if (!status) return

    if (status === 'UNMARKED' && entry.has_record) {
      if (canVoid) setVoidTarget({ id: entry.record_id, staff_id: entry.staff_id, full_name: entry.full_name })

      return
    }

    updateEntry(entry.staff_id, {
      status,
      check_in_time: status === 'PRESENT' ? entry.check_in_time || defaultWorkHours.start : '',
      check_out_time: status === 'PRESENT' ? entry.check_out_time || defaultWorkHours.end : ''
    })
  }

  const saveAttendance = async () => {
    if (guard.blocked) {
      toast.error(blockedMessage)

      return
    }

    if (editableEntries.some(entry => entry.status === 'PRESENT' && (!entry.check_in_time || !entry.check_out_time))) {
      toast.error(dictionary.validation.required)

      return
    }

    setSaving(true)

    try {
      const response = await fetch('/api/hrm/timesheets/bulk', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          date,
          locale,
          payrollOverride: guard.payrollOverride === true,
          holidayOverride: guard.holidayOverride === true,
          records: editableEntries.map(({ staff_id, status, check_in_time, check_out_time, notes }) => ({
            staff_id,
            status,
            check_in_time,
            check_out_time,
            notes
          }))
        })
      })

      const result = await response.json()

      if (!response.ok || !result.success) {
        toast.error(result.error || dictionary.messages.operationFailed)

        return
      }

      toast.success(result.message)
      await onSaved(result.data)
      onClose()
    } catch {
      toast.error(dictionary.messages.operationFailed)
    } finally {
      setSaving(false)
    }
  }

  return (
    <FormModal size='4xl' open={open} onClose={saving ? undefined : onClose}>
      <div className='form-surface-header flex items-start justify-between gap-4 border-be border-divider px-4 py-5 sm:px-6'>
        <div>
          <Typography variant='h5'>{dictionary.actions.mark}</Typography>
        </div>
        <IconButton onClick={onClose} disabled={saving} aria-label={dictionary.actions.cancel}>
          <i className='tabler-x' />
        </IconButton>
      </div>
      <Divider />

      <div className='flex min-h-0 flex-1 flex-col'>
        <div className='form-surface-scroll flex flex-col gap-6 px-4 pb-4 sm:px-6'>
          {showCompleteState ? (
            <div className='flex min-h-72 flex-1 flex-col items-center justify-center px-4 py-12 text-center'>
              <div className='mb-4 flex size-14 items-center justify-center rounded-full bg-primary/10 text-primary'>
                <i className='tabler-calendar-check text-3xl' />
              </div>
              <Typography variant='h6'>{dictionary.drawer.completeTitle}.</Typography>
              <Typography className='mt-1 max-w-sm' color='text.secondary'>
                {dictionary.drawer.completeDescription}
              </Typography>
            </div>
          ) : (
            <>
              <div className='space-y-4 pt-5 sm:px-0'>
                {blockedMessage && <Alert severity='warning'>{blockedMessage}</Alert>}
                {!editingStaffId && (
                  <>
                    <CustomTextField
                      fullWidth
                      size='small'
                      label={dictionary.filters.search}
                      placeholder={dictionary.filters.searchPlaceholder}
                      value={search}
                      onChange={event => setSearch(event.target.value)}
                      slotProps={{ input: { startAdornment: <i className='tabler-search me-2 text-textSecondary' /> } }}
                    />
                    <Typography variant='body2' color='text.secondary'>
                      {visibleEntries.length} {dictionary.fields.staff}
                    </Typography>
                  </>
                )}
              </div>

              {loading ? (
            <AttendanceDrawerSkeleton label={dictionary.drawer.title} />
          ) : (
            visibleEntries.map(entry => {
              const rowDisabled = controlsDisabled || entry.locked
              const showTimes = entry.status === 'PRESENT'

              return (
                <div
                  key={entry.staff_id}
                  className='attendance-staff-entry rounded-xl border border-divider bg-primary/5 p-4 dark:bg-actionHover'
                >
                  <div className='flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between'>
                    <div className='flex min-is-0 items-center gap-3'>
                      <UserAvatar
                        user={entry}
                        size={36}
                        className={entry.locked ? 'bg-info/15 text-info' : 'bg-primary/20 text-primary'}
                      />
                      <div className='min-is-0'>
                        <Typography className='truncate text-lg font-medium text-textPrimary dark:text-gray-200'>
                          {entry.full_name}
                        </Typography>
                        <Typography variant='body2' color='text.secondary' className='truncate'>
                          {entry.position || EMPTY_TABLE_CELL}
                          {entry.locked || entry.status?.startsWith('LEAVE')
                            ? ` · ${dictionary.status[entry.status] || dictionary.status.LEAVE}`
                            : ''}
                        </Typography>
                      </div>
                    </div>
                    {entry.locked ? (
                      <Typography variant='body2'>{dictionary.status[entry.status] || entry.status}</Typography>
                    ) : (
                      <ToggleButtonGroup
                        exclusive
                        size='small'
                        value={entry.status}
                        disabled={rowDisabled}
                        onChange={(_, status) => changeStatus(entry, status)}
                        className='grid w-full grid-cols-3 gap-1 rounded-lg border border-divider bg-actionHover p-1 sm:w-auto'
                      >
                        <ToggleButton
                          value='PRESENT'
                          className='rounded-md! border-0! px-3! py-1.5! text-xs! text-textSecondary! [&.Mui-selected]:bg-success/10! [&.Mui-selected]:text-success!'
                        >
                          {dictionary.status.PRESENT}
                        </ToggleButton>
                        <ToggleButton
                          value='ABSENT'
                          className='rounded-md! border-0! px-3! py-1.5! text-xs! text-textSecondary! [&.Mui-selected]:bg-error/10! [&.Mui-selected]:text-error!'
                        >
                          {dictionary.status.ABSENT}
                        </ToggleButton>
                        <ToggleButton
                          value='UNMARKED'
                          disabled={entry.has_record && !canVoid}
                          className='rounded-md! border-0! px-3! py-1.5! text-xs! text-textSecondary! [&.Mui-selected]:bg-info/10! [&.Mui-selected]:text-info! [&.Mui-selected]:shadow-sm!'
                        >
                          {dictionary.status.UNMARKED}
                        </ToggleButton>
                      </ToggleButtonGroup>
                    )}
                  </div>

                  <div className='mt-4 border-bs border-divider pt-4'>
                    {showTimes ? (
                      <div className='grid min-is-0 grid-cols-2 items-end gap-3 [&>*]:min-is-0'>
                        <NativeDateTimeInput
                          mode='time'
                          locale={locale}
                          size='small'
                          label={dictionary.fields.checkIn}
                          className='min-is-0 [&>div]:h-10'
                          minuteStep={1}
                          value={entry.check_in_time}
                          disabled={rowDisabled}
                          slotProps={{ inputLabel: { shrink: true } }}
                          onChange={event => updateEntry(entry.staff_id, { check_in_time: event.target.value })}
                        />
                        <NativeDateTimeInput
                          mode='time'
                          locale={locale}
                          size='small'
                          label={dictionary.fields.checkOut}
                          className='min-is-0 [&>div]:h-10'
                          minuteStep={1}
                          value={entry.check_out_time}
                          disabled={rowDisabled}
                          slotProps={{ inputLabel: { shrink: true } }}
                          onChange={event => updateEntry(entry.staff_id, { check_out_time: event.target.value })}
                        />
                      </div>
                    ) : entry.status === 'ABSENT' ? (
                      <CustomTextField
                        fullWidth
                        size='small'
                        label={dictionary.fields.notes}
                        value={entry.notes}
                        disabled={rowDisabled}
                        onChange={event => updateEntry(entry.staff_id, { notes: event.target.value })}
                        sx={{ '& .MuiInputBase-root': { minHeight: 40 } }}
                      />
                    ) : null}
                  </div>
                </div>
              )
            })
          )}

              {!loading && visibleEntries.length === 0 && (
                <div className='flex flex-1 flex-col items-center justify-center gap-2 py-12 text-center'>
                  <i className='tabler-user-search text-4xl text-textSecondary' />
                  <Typography variant='h6'>{dictionary.drawer.noStaffFound}</Typography>
                </div>
              )}
            </>
          )}
        </div>

        <Divider />
        <div className='form-surface-actions sticky bottom-0 z-20 flex flex-wrap items-center justify-between gap-3 border-bs border-divider p-4 sm:px-6'>
          {!showCompleteState ? (
            <div className='flex flex-wrap items-center gap-x-3 gap-y-1'>
              {statusSummary.map(({ status, count }) => (
                <Typography
                  key={status}
                  variant='body2'
                  className={
                    status === 'PRESENT'
                      ? 'font-medium text-emerald-600 dark:text-emerald-400'
                      : status === 'ABSENT'
                        ? 'font-medium text-rose-600 dark:text-rose-400'
                        : 'font-medium text-amber-600 dark:text-amber-400'
                  }
                >
                  {count} {dictionary.status[status]}
                </Typography>
              ))}
            </div>
          ) : (
            <div />
          )}
          <div className='flex items-center gap-3'>
            <Button variant='tonal' color='secondary' onClick={onClose} disabled={saving}>
              {dictionary.actions.cancel}
            </Button>
            {!showCompleteState && (
              <Button
                variant='contained'
                onClick={saveAttendance}
                disabled={controlsDisabled || editableEntries.length === 0}
              >
                <LoadingButtonContent loading={saving} loadingLabel={dictionary.actions.saving}>
                  {dictionary.actions.saveAll}
                </LoadingButtonContent>
              </Button>
            )}
          </div>
        </div>
      </div>
      <AttendanceVoidDialog
        record={voidTarget}
        locale={locale}
        dictionary={dictionary}
        payrollOverride={guard.payrollOverride}
        onClose={() => setVoidTarget(null)}
        onVoided={record =>
          updateEntry(record.staff_id, {
            has_record: false,
            record_id: null,
            status: 'UNMARKED',
            check_in_time: '',
            check_out_time: '',
            notes: ''
          })
        }
      />
    </FormModal>
  )
}

export default AttendanceDrawer
