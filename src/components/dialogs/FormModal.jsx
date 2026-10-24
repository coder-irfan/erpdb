'use client'

import Dialog from '@mui/material/Dialog'

const MODAL_WIDTHS = {
  xs: 444,
  '2xl': 672,
  '3xl': 768,
  '4xl': 896
}

/**
 * Shared shell for create/edit forms. The form itself remains responsible for
 * its header, sections, and actions. The modal paper owns vertical scrolling.
 */
const FormModal = ({ children, size = '3xl', slotProps, transitionDuration = 300, ...props }) => {
  const maxWidth = MODAL_WIDTHS[size] || MODAL_WIDTHS['3xl']

  return (
    <Dialog
      {...props}
      fullWidth
      maxWidth={false}
      scroll='paper'
      transitionDuration={transitionDuration}
      slotProps={{
        ...slotProps,
        backdrop: {
          ...slotProps?.backdrop,
          sx: [
            {
              backgroundColor: 'var(--backdrop-color)',
              backdropFilter: 'blur(4px)',
              WebkitBackdropFilter: 'blur(4px)'
            },
            ...(Array.isArray(slotProps?.backdrop?.sx)
              ? slotProps.backdrop.sx
              : slotProps?.backdrop?.sx
                ? [slotProps.backdrop.sx]
                : [])
          ]
        },
        paper: {
          ...slotProps?.paper,
          className: ['form-modal-paper', slotProps?.paper?.className].filter(Boolean).join(' '),
          sx: [
            {
              width: `min(${maxWidth}px, calc(100% - 32px)) !important`,
              maxWidth: `${maxWidth}px !important`,
              height: { xs: '88vh !important', md: 'auto !important' },
              minHeight: '0 !important',
              maxHeight: { xs: '90vh !important', md: '85vh !important' },
              margin: '16px !important',
              borderRadius: '16px !important',
              overflowY: 'auto',
              overflowX: 'hidden'
            },
            ...(Array.isArray(slotProps?.paper?.sx)
              ? slotProps.paper.sx
              : slotProps?.paper?.sx
                ? [slotProps.paper.sx]
                : [])
          ]
        }
      }}
    >
      {children}
    </Dialog>
  )
}

export default FormModal
