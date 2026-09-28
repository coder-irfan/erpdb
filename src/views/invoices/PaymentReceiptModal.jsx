'use client'

import { useEffect, useState } from 'react'

import Alert from '@mui/material/Alert'
import Button from '@mui/material/Button'
import CircularProgress from '@mui/material/CircularProgress'
import Dialog from '@mui/material/Dialog'
import DialogActions from '@mui/material/DialogActions'
import DialogContent from '@mui/material/DialogContent'
import DialogTitle from '@mui/material/DialogTitle'

import { getPaymentReceiptData } from '@/actions/invoices'

import { PaymentReceiptPdfDownloadLink, PaymentReceiptPdfPreview } from './PaymentReceiptPdf'

const PaymentReceiptModal = ({ open, paymentId, locale, dictionary, onClose }) => {
  const [receipt, setReceipt] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!open || !paymentId) return undefined

    let active = true

    setReceipt(null)
    setError('')
    getPaymentReceiptData(paymentId, { locale }).then(result => {
      if (!active) return
      if (result.success) setReceipt(result.data)
      else setError(result.error || dictionary.messages.loadFailed)
    })

    return () => {
      active = false
    }
  }, [dictionary.messages.loadFailed, locale, open, paymentId])

  const fileName = `${receipt?.payment?.receipt_number || 'payment-receipt'}.pdf`.replace(/[<>:"/\\|?*]+/g, '-')

  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth='xl'>
      <DialogTitle>{dictionary.receipt.title}</DialogTitle>
      <DialogContent dividers sx={{ height: '76vh', padding: 2, backgroundColor: '#fff' }}>
        {error ? (
          <Alert severity='error'>{error}</Alert>
        ) : receipt ? (
          <div className='size-full overflow-hidden rounded border border-divider bg-white'>
            <PaymentReceiptPdfPreview receipt={receipt} locale={locale} dictionary={dictionary} />
          </div>
        ) : (
          <div className='flex size-full items-center justify-center'>
            <CircularProgress />
          </div>
        )}
      </DialogContent>
      <DialogActions className='px-4 py-4 sm:px-6'>
        <Button color='secondary' variant='tonal' onClick={onClose}>
          {dictionary.actions.close}
        </Button>
        {receipt && (
          <PaymentReceiptPdfDownloadLink receipt={receipt} locale={locale} dictionary={dictionary} fileName={fileName}>
            {({ loading }) => (
              <Button
                component='span'
                variant='contained'
                disabled={loading}
                startIcon={<i className='tabler-download' />}
              >
                {loading ? dictionary.print.preparingPdf || 'Preparing PDF…' : dictionary.receipt.downloadPdf}
              </Button>
            )}
          </PaymentReceiptPdfDownloadLink>
        )}
      </DialogActions>
    </Dialog>
  )
}

export default PaymentReceiptModal
