'use client'

import { Component, useEffect, useState } from 'react'

import Button from '@mui/material/Button'
import CircularProgress from '@mui/material/CircularProgress'
import Dialog from '@mui/material/Dialog'
import DialogActions from '@mui/material/DialogActions'
import DialogContent from '@mui/material/DialogContent'
import DialogTitle from '@mui/material/DialogTitle'
import { alpha, useTheme } from '@mui/material/styles'

const PREVIEW_WIDTHS = {
  'A5-portrait': 820,
  'A5-landscape': 1020,
  'A4-portrait': 1150,
  'A4-landscape': 1380,
  'LETTER-portrait': 1100,
  'LETTER-landscape': 1300
}

const getPreviewWidth = (pageSize, orientation) =>
  PREVIEW_WIDTHS[`${String(pageSize || 'A4').toUpperCase()}-${orientation || 'portrait'}`] ||
  PREVIEW_WIDTHS['A4-portrait']

class PdfPreviewBoundary extends Component {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  componentDidCatch(error) {
    this.props.onError?.(error)
  }

  render() {
    return this.state.failed ? null : this.props.children
  }
}

const PdfPreviewModal = ({
  open,
  title,
  icon = 'tabler-file-type-pdf',
  pageSize = 'A4',
  orientation = 'portrait',
  loading = false,
  error,
  closeLabel = 'Close',
  onClose,
  previewKey,
  renderPreview,
  actions,
  onPreviewError,
  previewTimeout = 30000
}) => {
  const theme = useTheme()
  const [previewLoading, setPreviewLoading] = useState(true)
  const width = getPreviewWidth(pageSize, orientation)

  useEffect(() => {
    if (open) setPreviewLoading(true)
  }, [open, previewKey])

  useEffect(() => {
    if (!open || loading || error || !previewLoading || !previewTimeout) return undefined

    const timeout = setTimeout(() => {
      setPreviewLoading(false)
      onPreviewError?.()
    }, previewTimeout)

    return () => clearTimeout(timeout)
  }, [error, loading, onPreviewError, open, previewLoading, previewTimeout, previewKey])

  const handlePreviewError = error => {
    setPreviewLoading(false)
    onPreviewError?.(error)
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      fullWidth
      maxWidth={false}
      PaperProps={{
        sx: { width: `min(${width}px, calc(100% - 32px))`, maxWidth: 'none', borderRadius: 3, overflow: 'hidden' }
      }}
    >
      <DialogTitle
        className='flex items-center gap-3 px-5 py-4 sm:px-6'
        sx={{ borderBottom: 1, borderColor: 'divider', backgroundColor: alpha(theme.palette.primary.main, 0.08) }}
      >
        <span
          className='flex size-9 shrink-0 items-center justify-center rounded'
          style={{ backgroundColor: theme.palette.primary.main, color: theme.palette.primary.contrastText }}
        >
          <i className={`${icon} text-xl`} />
        </span>
        <span className='min-w-0 truncate font-semibold'>{title}</span>
      </DialogTitle>
      <DialogContent
        dividers
        className='custom-scrollbar flex flex-col gap-4 overflow-y-auto p-4 sm:p-6'
        sx={{ height: orientation === 'landscape' ? '78vh' : '74vh', backgroundColor: 'background.default' }}
      >
        {error ? (
          error
        ) : (
          <div className='relative min-h-0 flex-1 overflow-hidden rounded border border-divider bg-white shadow-sm'>
            {!loading && renderPreview && (
              <PdfPreviewBoundary
                key={`${previewKey || 'preview'}-${open ? 'open' : 'closed'}`}
                onError={handlePreviewError}
              >
                {renderPreview({
                  onLoad: () => setPreviewLoading(false),
                  onError: handlePreviewError
                })}
              </PdfPreviewBoundary>
            )}
            {(loading || previewLoading) && (
              <div className='absolute inset-0 z-10 flex items-center justify-center bg-white/85' aria-live='polite'>
                <CircularProgress size={36} />
              </div>
            )}
          </div>
        )}
      </DialogContent>
      <DialogActions className='gap-2 px-4 py-4 sm:px-6'>
        <Button color='secondary' variant='tonal' onClick={onClose}>
          {closeLabel}
        </Button>
        {actions}
      </DialogActions>
    </Dialog>
  )
}

export default PdfPreviewModal
