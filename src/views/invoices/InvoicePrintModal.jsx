'use client'

import Button from '@mui/material/Button'
import Dialog from '@mui/material/Dialog'
import DialogActions from '@mui/material/DialogActions'
import DialogContent from '@mui/material/DialogContent'
import DialogTitle from '@mui/material/DialogTitle'
import Typography from '@mui/material/Typography'

import { InvoicePdfDownloadLink, InvoicePdfPreview } from './InvoicePdf'

const InvoicePrintModal = ({ open, invoice, setup, locale, dictionary, onClose }) => {
  if (!invoice) return null

  const fileName = `${invoice.invoice_number || 'invoice'}.pdf`.replace(/[<>:"/\\|?*]+/g, '-')
  const title = dictionary.print.invoice || dictionary.print.commercialInvoice

  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth='xl'>
      <DialogTitle>{title}</DialogTitle>
      <DialogContent dividers className='p-2 sm:p-4' sx={{ height: '76vh', backgroundColor: '#fff' }}>
        <div className='size-full overflow-hidden rounded border border-divider bg-white'>
          <InvoicePdfPreview invoice={invoice} setup={setup} locale={locale} dictionary={dictionary} />
        </div>
      </DialogContent>
      <DialogActions className='px-4 py-4 sm:px-6'>
        <Button variant='tonal' color='secondary' onClick={onClose}>
          {dictionary.actions.close}
        </Button>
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
      </DialogActions>
    </Dialog>
  )
}

export default InvoicePrintModal
