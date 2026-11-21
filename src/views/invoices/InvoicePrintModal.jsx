'use client'

import DirectPdfPrint from '@/components/print/DirectPdfPrint'

import InvoicePdf from './InvoicePdf'

const InvoicePrintModal = ({ open, invoice, setup, locale, dictionary, onClose }) => {
  if (!invoice) return null

  return (
    <DirectPdfPrint
      open={open}
      printKey={invoice.id}
      onClose={onClose}
      document={<InvoicePdf invoice={invoice} setup={setup} locale={locale} dictionary={dictionary} />}
    />
  )
}

export default InvoicePrintModal
