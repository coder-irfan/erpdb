'use client'

import Button from '@mui/material/Button'

import PdfPreviewModal from '@/components/pdf/PdfPreviewModal'

import { InvoicePdfDownloadLink, InvoicePdfPreview } from './InvoicePdf'

const InvoicePrintModal = ({ open, invoice, setup, locale, dictionary, onClose }) => {
  if (!invoice) return null

  const fileName = `${invoice.invoice_number || 'invoice'}.pdf`.replace(/[<>:"/\\|?*]+/g, '-')
  const title = dictionary.print.invoice || dictionary.print.commercialInvoice

  return (
    <PdfPreviewModal
      open={open}
      onClose={onClose}
      title={title}
      icon='tabler-file-invoice'
      pageSize='A4'
      orientation='portrait'
      previewKey={invoice.id}
      closeLabel={dictionary.actions.close}
      renderPreview={({ onLoad }) => (
        <InvoicePdfPreview invoice={invoice} setup={setup} locale={locale} dictionary={dictionary} onLoad={onLoad} />
      )}
      actions={
        <InvoicePdfDownloadLink
          invoice={invoice}
          setup={setup}
          locale={locale}
          dictionary={dictionary}
          fileName={fileName}
        >
          {({ loading }) => (
            <Button
              component='span'
              variant='contained'
              disabled={loading}
              startIcon={<i className='tabler-download' />}
            >
              {loading
                ? dictionary.print.preparingPdf || 'Preparing PDF…'
                : dictionary.print.downloadPdf || dictionary.actions.printDownload}
            </Button>
          )}
        </InvoicePdfDownloadLink>
      }
    />
  )
}

export default InvoicePrintModal
