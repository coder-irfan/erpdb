'use client'

import Button from '@mui/material/Button'

import PdfPreviewModal from '@/components/pdf/PdfPreviewModal'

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
  const labels = dictionary.print?.pdf || dictionary.pdf || {}

  const fileName = `payroll-financials-${startDate || 'report'}-${endDate || 'report'}.pdf`.replace(
    /[<>:"/\\|?*]+/g,
    '-'
  )

  return (
    <PdfPreviewModal
      open={open}
      onClose={onClose}
      title={dictionary.tabs?.payroll?.label || dictionary.tabs?.salary?.label || 'Payroll & Financials Report'}
      icon='tabler-report-money'
      pageSize='A4'
      orientation='landscape'
      previewKey={`${startDate}-${endDate}-${generatedAt}`}
      closeLabel={labels.close || dictionary.actions.close || 'Close'}
      renderPreview={({ onLoad }) => <PayrollReportPdfPreview {...pdfProps} onLoad={onLoad} />}
      actions={
        <PayrollReportPdfDownloadLink {...pdfProps} fileName={fileName}>
          {({ loading }) => (
            <Button
              component='span'
              variant='contained'
              disabled={loading}
              startIcon={<i className='tabler-download' />}
            >
              {loading ? labels.preparingPdf || 'Preparing PDF...' : labels.downloadPdf || 'Download PDF'}
            </Button>
          )}
        </PayrollReportPdfDownloadLink>
      }
    />
  )
}

export default PayrollReportPdfModal
