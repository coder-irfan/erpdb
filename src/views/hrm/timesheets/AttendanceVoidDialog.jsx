'use client'

import { useEffect, useState } from 'react'

import Button from '@mui/material/Button'
import Dialog from '@mui/material/Dialog'
import DialogActions from '@mui/material/DialogActions'
import DialogContent from '@mui/material/DialogContent'
import DialogTitle from '@mui/material/DialogTitle'
import Typography from '@mui/material/Typography'
import { toast } from 'sonner'

import CustomTextField from '@core/components/mui/TextField'
import LoadingButtonContent from '@/components/LoadingButtonContent'

const AttendanceVoidDialog = ({ record, locale, dictionary, payrollOverride, onClose, onVoided }) => {
  const [reason, setReason] = useState('')
  const [saving, setSaving] = useState(false)

  useEffect(() => { setReason('') }, [record?.id])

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
    <Dialog open={Boolean(record)} onClose={saving ? undefined : onClose} fullWidth maxWidth='sm'>
      <DialogTitle>{dictionary.void.title}</DialogTitle>
      <DialogContent className='flex flex-col gap-4'>
        <Typography color='text.secondary'>{dictionary.void.description}</Typography>
        <Typography className='font-semibold'>{record?.full_name || record?.staff?.full_name}</Typography>
        <CustomTextField autoFocus required fullWidth multiline minRows={3} label={dictionary.void.reason}
          value={reason} onChange={event => setReason(event.target.value)}
          slotProps={{ htmlInput: { maxLength: 2000 } }} helperText={dictionary.void.reasonHint} />
      </DialogContent>
      <DialogActions>
        <Button color='secondary' variant='tonal' onClick={onClose} disabled={saving}>{dictionary.actions.cancel}</Button>
        <Button color='error' variant='contained' onClick={submit} disabled={saving || !reason.trim()}>
          <LoadingButtonContent loading={saving} loadingLabel={dictionary.actions.saving}>{dictionary.void.action}</LoadingButtonContent>
        </Button>
      </DialogActions>
    </Dialog>
  )
}

export default AttendanceVoidDialog
