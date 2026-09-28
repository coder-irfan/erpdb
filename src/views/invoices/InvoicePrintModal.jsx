'use client'

import Button from '@mui/material/Button'
import Dialog from '@mui/material/Dialog'
import DialogContent from '@mui/material/DialogContent'
import DialogTitle from '@mui/material/DialogTitle'
import Typography from '@mui/material/Typography'

import ContractInvoicePrint from './ContractInvoicePrint'
import { InvoicePdfDownloadLink } from './InvoicePdf'

const InvoicePrintModal = ({ open, invoice, setup, locale, dictionary, onClose }) => {
  if (!invoice) return null

  const fileName = `${invoice.invoice_number || 'invoice'}.pdf`.replace(/[<>:"/\\|?*]+/g, '-')

  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth='md'>
      <DialogTitle component='div' className='no-print flex flex-wrap items-center justify-between gap-3'>
        <Typography variant='h5' component='span'>
          {dictionary.print.invoice || dictionary.print.commercialInvoice}
        </Typography>
        <div className='flex flex-wrap gap-2'>
          <Button variant='tonal' startIcon={<i className='tabler-printer' />} onClick={() => window.print()}>
            {dictionary.actions.printDocument || dictionary.actions.printDownload}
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
          <Button variant='tonal' color='secondary' onClick={onClose}>
            {dictionary.actions.close}
          </Button>
        </div>
      </DialogTitle>
      <DialogContent dividers className='standard-print-preview bg-gray-50 p-2 sm:p-6'>
        <ContractInvoicePrint invoice={invoice} setup={setup} locale={locale} dictionary={dictionary} />
      </DialogContent>
    </Dialog>
  )
}

export default InvoicePrintModal
