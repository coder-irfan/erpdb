'use client'

import { useEffect, useState } from 'react'

import Button from '@mui/material/Button'
import Dialog from '@mui/material/Dialog'
import DialogActions from '@mui/material/DialogActions'
import DialogContent from '@mui/material/DialogContent'
import DialogTitle from '@mui/material/DialogTitle'
import IconButton from '@mui/material/IconButton'
import Typography from '@mui/material/Typography'
import { toast } from 'sonner'

import CustomTextField from '@core/components/mui/TextField'
import { correctTaskTimeLog } from '@/actions/tasks'
import LoadingButtonContent from '@/components/LoadingButtonContent'
import NativeDateTimeInput from '@/components/inputs/NativeDateTimeInput'
import { toDateInputValue } from '@/utils/contractDuration'

const TaskTimeLogCorrectionDialog = ({ open, task, timeLog, locale, dictionary, onClose, onSaved }) => {
  const copy = dictionary.timeCorrection || {
    title: 'Correct time log',
    description: 'Change the hours, or reverse this entry. A reason is required.',
    correct: 'Save correction',
    reverse: 'Reverse entry'
  }

  const [hours, setHours] = useState('')
  const [workDate, setWorkDate] = useState('')
  const [notes, setNotes] = useState('')
  const [reason, setReason] = useState('')
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (!open || !timeLog) return
    setHours(String(timeLog.worked_hours || ''))
    setWorkDate(toDateInputValue(timeLog.work_date))
    setNotes(timeLog.notes || '')
    setReason('')
  }, [open, timeLog])

  const submit = async action => {
    setSaving(true)

    const result = await correctTaskTimeLog(task.id, timeLog.id, {
      action,
      hours,
      work_date: workDate,
      notes,
      reason,
      locale
    })

    setSaving(false)
    if (!result.success) return toast.error(result.error || dictionary.messages.operationFailed)
    toast.success(result.message)
    onClose()
    await onSaved()
  }

  return (
    <Dialog open={open} onClose={saving ? undefined : onClose} fullWidth maxWidth='sm'>
      <DialogTitle className='flex items-start justify-between gap-3'>
        <div>
          <Typography variant='h5'>{copy.title}</Typography>
          <Typography color='text.secondary'>{copy.description}</Typography>
        </div>
        <IconButton onClick={onClose} disabled={saving}><i className='tabler-x' /></IconButton>
      </DialogTitle>
      <DialogContent dividers className='grid grid-cols-12 gap-4'>
        <CustomTextField className='col-span-12 sm:col-span-6' type='number' label={dictionary.fields.hoursToAdd} value={hours} onChange={event => setHours(event.target.value)} inputProps={{ min: 0.01, step: '0.25' }} disabled={saving} />
        <NativeDateTimeInput className='col-span-12 sm:col-span-6' locale={locale} label={dictionary.fields.workDate} value={workDate} onChange={event => setWorkDate(event.target.value)} inputProps={{ min: toDateInputValue(task?.created_at), max: toDateInputValue(new Date()) }} disabled={saving} />
        <CustomTextField className='col-span-12' multiline minRows={2} label={dictionary.fields.workNotes} value={notes} onChange={event => setNotes(event.target.value)} disabled={saving} />
        <CustomTextField className='col-span-12' required multiline minRows={2} label={dictionary.fields.reason || 'Reason'} value={reason} onChange={event => setReason(event.target.value)} disabled={saving} />
      </DialogContent>
      <DialogActions className='p-5'>
        <Button variant='tonal' color='secondary' onClick={onClose} disabled={saving}>{dictionary.actions.cancel}</Button>
        <Button variant='tonal' color='error' onClick={() => submit('REVERSE')} disabled={saving || !reason.trim()}>{copy.reverse}</Button>
        <Button variant='contained' onClick={() => submit('CORRECT')} disabled={saving || !reason.trim()}>
          <LoadingButtonContent loading={saving} loadingLabel={dictionary.actions.saving}>{copy.correct}</LoadingButtonContent>
        </Button>
      </DialogActions>
    </Dialog>
  )
}

export default TaskTimeLogCorrectionDialog
