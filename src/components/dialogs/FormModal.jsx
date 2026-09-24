'use client'

import Dialog from '@mui/material/Dialog'

const MODAL_WIDTHS = {
  '2xl': 672,
  '3xl': 768,
  '4xl': 896
}

/**
 * Shared shell for create/edit forms. The form itself remains responsible for
 * its sticky header, scroll region, sections, and actions.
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
              backgroundColor: 'rgb(15 23 42 / 48%)',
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
          sx: [
            {
              width: `min(${maxWidth}px, calc(100% - 32px)) !important`,
              maxWidth: `${maxWidth}px !important`,
              height: 'auto !important',
              minHeight: '0 !important',
              maxHeight: '85vh !important',
              margin: '16px !important',
              borderRadius: 'var(--mui-shape-customBorderRadius-lg) !important',
              overflow: 'hidden'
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
