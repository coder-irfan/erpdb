'use client'

import { useEffect, useState } from 'react'

import Button from '@mui/material/Button'
import Dialog from '@mui/material/Dialog'
import DialogActions from '@mui/material/DialogActions'
import DialogContent from '@mui/material/DialogContent'
import DialogTitle from '@mui/material/DialogTitle'
import IconButton from '@mui/material/IconButton'
import Typography from '@mui/material/Typography'

import CustomTextField from '@core/components/mui/TextField'
import LoadingButtonContent from '@/components/LoadingButtonContent'

import PermissionMatrix from './PermissionMatrix'

const replaceToken = (value, token, replacement) => value.replace(`{${token}}`, replacement)

const PermissionDrawer = ({ open, role, groups, onClose, onSave, translations, isEditing = false }) => {
  const [selectedPermissionIds, setSelectedPermissionIds] = useState([])
  const [isSaving, setIsSaving] = useState(false)
  const isRoleKeyLocked = Boolean(isEditing || role?.id)

  useEffect(() => {
    setSelectedPermissionIds(role?.permissions?.map(permission => permission.id) ?? [])
  }, [role])

  const handleSave = async () => {
    if (!role) return

    setIsSaving(true)

    try {
      const succeeded = await onSave(role.id, selectedPermissionIds)

      if (succeeded) onClose()
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <Dialog
      open={open}
      onClose={isSaving ? undefined : onClose}
      fullWidth
      maxWidth='lg'
      PaperProps={{ className: 'form-dialog-paper' }}
    >
      <DialogTitle className='flex items-start justify-between gap-4'>
        <div>
          <Typography variant='h5'>{translations.permissionMatrix}</Typography>
          <Typography color='text.secondary'>
            {replaceToken(translations.permissionMatrixDescription, 'role', role?.displayName ?? '')}
          </Typography>
        </div>
        <IconButton onClick={onClose} disabled={isSaving} aria-label={translations.close}>
          <i className='tabler-x' />
        </IconButton>
      </DialogTitle>
      <DialogContent dividers className='form-dialog-grid grid max-bs-none grid-cols-12 gap-5'>
        <div className='form-field-full grid grid-cols-12 gap-5'>
          <CustomTextField
            fullWidth
            disabled={Boolean(isEditing || role?.id)}
            label={translations.createRoleForm.name}
            value={role?.name ?? ''}
            helperText={translations.createRoleForm.lockedHelper}
            className='form-field-pair'
            sx={{
              '& .MuiInputBase-root.Mui-disabled': {
                bgcolor: 'action.hover',
                cursor: 'not-allowed',
                opacity: 0.75
              }
            }}
            slotProps={{
              input: {
                readOnly: Boolean(isEditing || role?.id),
                endAdornment: <i className='tabler-lock text-textSecondary' aria-hidden='true' />
              },
              htmlInput: {
                readOnly: Boolean(isEditing || role?.id),
                'aria-readonly': isRoleKeyLocked
              }
            }}
          />
          <div className='form-field-full'>
            <PermissionMatrix
              groups={groups}
              selectedPermissionIds={selectedPermissionIds}
              onChange={setSelectedPermissionIds}
              translations={translations}
              disabled={isSaving}
            />
          </div>
        </div>
      </DialogContent>
      <DialogActions className='p-6'>
        <Button variant='tonal' color='secondary' onClick={onClose} disabled={isSaving}>
          {translations.cancel}
        </Button>
        <Button variant='contained' onClick={handleSave} disabled={isSaving || role?.name === 'super_admin'}>
          <LoadingButtonContent loading={isSaving} loadingLabel={translations.saving}>
            {translations.savePermissions}
          </LoadingButtonContent>
        </Button>
      </DialogActions>
    </Dialog>
  )
}

export default PermissionDrawer
