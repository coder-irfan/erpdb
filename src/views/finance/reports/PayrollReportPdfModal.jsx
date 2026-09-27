'use client'

import Button from '@mui/material/Button'
import Dialog from '@mui/material/Dialog'
import DialogActions from '@mui/material/DialogActions'
import DialogContent from '@mui/material/DialogContent'
import DialogTitle from '@mui/material/DialogTitle'

import { PayrollReportPdfDownloadLink, PayrollReportPdfPreview } from './PayrollReportPdf'

const PayrollReportPdfModal = ({
  open,
  rows,
  setup,
  locale,
  dictionary,
  startDate,
  endDate,
  generatedAt,
  displayCurrency,
  onClose
}) => {
  const pdfProps = { rows, setup, locale, dictionary, startDate, endDate, generatedAt, displayCurrency }

  const fileName = `payroll-financials-${startDate || 'report'}-${endDate || 'report'}.pdf`.replace(
    /[<>:"/\\|?*]+/g,
    '-'
  )

  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth='xl'>
      <DialogTitle>Payroll &amp; Financials Report</DialogTitle>
      <DialogContent dividers sx={{ height: '76vh', padding: 2, backgroundColor: '#fff' }}>
        <div className='size-full overflow-hidden rounded border border-divider bg-white'>
          <PayrollReportPdfPreview {...pdfProps} />
        </div>
      </DialogContent>
      <DialogActions className='px-4 py-4'>
        <Button color='secondary' variant='tonal' onClick={onClose}>
          Close
        </Button>
        <PayrollReportPdfDownloadLink {...pdfProps} fileName={fileName}>
          {({ loading }) => (
            <Button
              component='span'
              variant='contained'
              disabled={loading}
              startIcon={<i className='tabler-download' />}
            >
              {loading ? 'Preparing PDF…' : 'Download PDF'}
            </Button>
          )}
        </PayrollReportPdfDownloadLink>
      </DialogActions>
    </Dialog>
  )
}

export default PayrollReportPdfModal
