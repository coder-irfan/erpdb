'use client'

import Button from '@mui/material/Button'
import Dialog from '@mui/material/Dialog'
import DialogActions from '@mui/material/DialogActions'
import DialogContent from '@mui/material/DialogContent'
import DialogTitle from '@mui/material/DialogTitle'

import {
  ContractExpirationReportPdfDownloadLink,
  ContractExpirationReportPdfPreview
} from './ContractExpirationReportPdf'

const ContractExpirationReportPdfModal = ({
  open,
  rows,
  summary,
  setup,
  locale,
  dictionary,
  startDate,
  endDate,
  selectedStaff,
  generatedAt,
  onClose
}) => {
  const pdfProps = { rows, summary, setup, locale, dictionary, startDate, endDate, selectedStaff, generatedAt }
  const labels = dictionary.print?.pdf || dictionary.pdf || {}

  const fileName = `contract-expirations-${startDate || 'report'}-${endDate || 'report'}.pdf`.replace(
    /[<>:"/\\|?*]+/g,
    '-'
  )

  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth='xl'>
      <DialogTitle>{dictionary.tabs?.contracts?.label || 'Contract Expirations Report'}</DialogTitle>
      <DialogContent dividers sx={{ height: '76vh', padding: 2, backgroundColor: '#fff' }}>
        <div className='size-full overflow-hidden rounded border border-divider bg-white'>
          <ContractExpirationReportPdfPreview {...pdfProps} />
        </div>
      </DialogContent>
      <DialogActions className='px-4 py-4'>
        <Button color='secondary' variant='tonal' onClick={onClose}>
          {labels.close || 'Close'}
        </Button>
        <ContractExpirationReportPdfDownloadLink {...pdfProps} fileName={fileName}>
          {({ loading }) => (
            <Button
              component='span'
              variant='contained'
              disabled={loading}
              startIcon={<i className='tabler-download' />}
            >
              {loading ? labels.preparingPdf || 'Preparing PDF…' : labels.downloadPdf || 'Download PDF'}
            </Button>
          )}
        </ContractExpirationReportPdfDownloadLink>
      </DialogActions>
    </Dialog>
  )
}

export default ContractExpirationReportPdfModal
