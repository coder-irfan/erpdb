'use client'

import { useEffect, useState } from 'react'

import Button from '@mui/material/Button'
import Dialog from '@mui/material/Dialog'
import DialogContent from '@mui/material/DialogContent'
import Typography from '@mui/material/Typography'
import { toast } from 'sonner'

import CustomTextField from '@core/components/mui/TextField'
import LoadingButtonContent from '@/components/LoadingButtonContent'

const AttendanceVoidDialog = ({ record, locale, dictionary, payrollOverride, onClose, onVoided }) => {
  const [reason, setReason] = useState('')
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    setReason('')
  }, [record?.id])

  const submit = async () => {
    if (!record || !reason.trim()) return
    setSaving(true)

    try {
      const params = new URLSearchParams({ locale })

      if (payrollOverride) params.set('payroll_override', 'true')

      const response = await fetch(`/api/hrm/timesheets/${record.id}?${params}`, {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reason: reason.trim() })
      })

      const result = await response.json()

      if (!response.ok || !result.success) return toast.error(result.error || dictionary.messages.operationFailed)
      toast.success(result.message)
      onVoided(record)
      onClose()
    } catch {
      toast.error(dictionary.messages.operationFailed)
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog
      open={Boolean(record)}
      onClose={saving ? undefined : onClose}
      fullWidth
      maxWidth='xs'
      aria-labelledby='void-attendance-title'
      PaperProps={{ className: 'confirmation-dialog' }}
    >
      <DialogContent className='flex flex-col items-center px-5 pb-6 pt-7 text-center sm:px-8 sm:pb-8'>
        <div className='mb-4 flex size-14 items-center justify-center rounded-full bg-errorLighter text-error'>
          <i className='tabler-trash-x text-3xl' />
        </div>
        <Typography id='void-attendance-title' variant='h5' className='font-semibold'>
          {dictionary.void.title}
        </Typography>
        <Typography color='text.secondary' className='mt-2 max-is-[380px] leading-relaxed'>
          {dictionary.void.description}
        </Typography>
        <div className='mt-4 w-full rounded border border-error/20 bg-errorLighter px-4 py-3'>
          <Typography className='break-words font-semibold' color='text.primary'>
            {record?.full_name || record?.staff?.full_name}
          </Typography>
        </div>
        <CustomTextField
          autoFocus
          required
          fullWidth
          multiline
          minRows={3}
          className='mt-4 text-start'
          label={dictionary.void.reason}
          value={reason}
          onChange={event => setReason(event.target.value)}
          slotProps={{ htmlInput: { maxLength: 2000 } }}
          helperText={dictionary.void.reasonHint}
        />
        <div className='mt-6 grid w-full grid-cols-2 gap-3'>
          <Button color='secondary' variant='tonal' onClick={onClose} disabled={saving}>
            {dictionary.actions.cancel}
          </Button>
          <Button color='error' variant='contained' onClick={submit} disabled={saving || !reason.trim()}>
            <LoadingButtonContent loading={saving} loadingLabel={dictionary.actions.saving}>
              {dictionary.void.action}
            </LoadingButtonContent>
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}

export default AttendanceVoidDialog
