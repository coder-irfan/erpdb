'use client'

import { useEffect, useState } from 'react'

import { getInvoiceDetail } from '@/actions/invoices'
import DirectPdfPrint from '@/components/print/DirectPdfPrint'

import InvoicePdf from '@/views/invoices/InvoicePdf'
import FinanceIncomePdf from './FinanceIncomePdf'

const FinanceIncomePrintModal = ({ open, income, setup, locale, dictionary, invoiceDictionary, onClose }) => {
  const [invoice, setInvoice] = useState(null)

  useEffect(() => {
    if (!open || !income?.invoice_id) {
      setInvoice(null)

      return undefined
    }

    let active = true

    setInvoice(null)
    getInvoiceDetail(income.invoice_id, { locale }).then(result => {
      if (active && result.success) setInvoice(result.data)
    })

    return () => {
      active = false
    }
  }, [income?.invoice_id, locale, open])

  if (!income) return null

  return (
    <DirectPdfPrint
      open={open}
      printKey={income.id}
      onClose={onClose}
      document={
        income.invoice_id ? (
          invoice ? (
            <InvoicePdf
              invoice={invoice}
              paymentDetails={income}
              setup={setup}
              locale={locale}
              dictionary={invoiceDictionary}
            />
          ) : null
        ) : (
          <FinanceIncomePdf income={income} setup={setup} locale={locale} dictionary={dictionary} />
        )
      }
    />
  )
}

export default FinanceIncomePrintModal
