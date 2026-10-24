'use client'

import Button from '@mui/material/Button'

import PdfPreviewModal from '@/components/pdf/PdfPreviewModal'

import { LoanReportPdfDownloadLink, LoanReportPdfPreview } from './LoanReportPdf'

const LoanReportPdfModal = ({
  open,
  rows,
  summary,
  setup,
  locale,
  dictionary,
  startDate,
  endDate,
  displayCurrency,
  generatedAt,
  portfolioTitle,
  portfolio,
  onClose
}) => {
  const pdfProps = {
    rows,
    summary,
    setup,
    locale,
    dictionary,
    startDate,
    endDate,
    displayCurrency,
    generatedAt,
    portfolioTitle,
    portfolio
  }

  const print = dictionary.print || {}
  const fileName = `loan-report-${startDate || 'report'}-${endDate || 'report'}.pdf`.replace(/[<>:"/\\|?*]+/g, '-')

  return (
    <PdfPreviewModal
      open={open}
      onClose={onClose}
      title={portfolioTitle || dictionary.tabs?.loans?.label || 'Loans'}
      icon='tabler-building-bank'
      pageSize='A4'
      orientation='landscape'
      previewKey={`${startDate}-${endDate}-${portfolioTitle}-${generatedAt}`}
      closeLabel={dictionary.actions.close || 'Close'}
      renderPreview={({ onLoad }) => <LoanReportPdfPreview {...pdfProps} onLoad={onLoad} />}
      actions={
        <LoanReportPdfDownloadLink {...pdfProps} fileName={fileName}>
          {({ loading }) => (
            <Button
              component='span'
              variant='contained'
              disabled={loading}
              startIcon={<i className='tabler-download' />}
            >
              {loading ? print.preparingPdf || 'Preparing PDF…' : print.downloadPdf || 'Download PDF'}
            </Button>
          )}
        </LoanReportPdfDownloadLink>
      }
    />
  )
}

export default LoanReportPdfModal
