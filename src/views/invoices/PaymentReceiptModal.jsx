'use client'

import { useEffect, useState } from 'react'

import { getPaymentReceiptData } from '@/actions/invoices'
import DirectPdfPrint from '@/components/print/DirectPdfPrint'

import PaymentReceiptPdf from './PaymentReceiptPdf'

const PaymentReceiptModal = ({ open, paymentId, locale, dictionary, onClose }) => {
  const [receipt, setReceipt] = useState(null)

  useEffect(() => {
    if (!open || !paymentId) return undefined

    let active = true

    setReceipt(null)
    getPaymentReceiptData(paymentId, { locale }).then(result => {
      if (active && result.success) setReceipt(result.data)
    })

    return () => {
      active = false
    }
  }, [locale, open, paymentId])

  return (
    <DirectPdfPrint
      open={open}
      printKey={receipt?.payment?.id || paymentId}
      onClose={onClose}
      document={receipt ? <PaymentReceiptPdf receipt={receipt} locale={locale} dictionary={dictionary} /> : null}
    />
  )
}

export default PaymentReceiptModal
