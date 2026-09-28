'use client'

import { useEffect, useState } from 'react'

import Alert from '@mui/material/Alert'
import Button from '@mui/material/Button'

import { getPaymentReceiptData } from '@/actions/invoices'
import PdfPreviewModal from '@/components/pdf/PdfPreviewModal'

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
    <PdfPreviewModal
      open={open}
      onClose={onClose}
      title={dictionary.receipt.title}
      icon='tabler-receipt'
      pageSize='A4'
      orientation='portrait'
      loading={!receipt && !error}
      error={error ? <Alert severity='error'>{error}</Alert> : null}
      closeLabel={dictionary.actions.close}
      previewKey={receipt?.payment?.id || paymentId}
      renderPreview={({ onLoad }) =>
        receipt ? (
          <PaymentReceiptPdfPreview receipt={receipt} locale={locale} dictionary={dictionary} onLoad={onLoad} />
        ) : null
      }
      actions={
        receipt ? (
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
        ) : null
      }
    />
  )
}

export default PaymentReceiptModal
