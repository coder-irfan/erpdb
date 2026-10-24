'use client'

import Dialog from '@mui/material/Dialog'

const SecurityDialog = ({ children, slotProps, ...props }) => (
  <Dialog
    {...props}
    fullWidth
    maxWidth='xs'
    slotProps={{
      ...slotProps,
      paper: {
        ...slotProps?.paper,
        className: ['profile-security-dialog', 'overflow-hidden', 'rounded-2xl', slotProps?.paper?.className]
          .filter(Boolean)
          .join(' ')
      }
    }}
  >
    {children}
  </Dialog>
)

export default SecurityDialog
