'use client'

import Button from '@mui/material/Button'

import PdfPreviewModal from '@/components/pdf/PdfPreviewModal'

import { ExpenseReportPdfDownloadLink, ExpenseReportPdfPreview } from './ExpenseReportPdf'

const ExpenseReportPdfModal = ({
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
  onClose
}) => {
  const pdfProps = { rows, summary, setup, locale, dictionary, startDate, endDate, displayCurrency, generatedAt }
  const print = dictionary.print || {}
  const fileName = `expense-report-${startDate || 'report'}-${endDate || 'report'}.pdf`.replace(/[<>:"/\\|?*]+/g, '-')

  return (
    <PdfPreviewModal
      open={open}
      onClose={onClose}
      title={dictionary.tabs?.expenses?.label || 'Expenses'}
      icon='tabler-report-money'
      pageSize='A4'
      orientation='landscape'
      previewKey={`${startDate}-${endDate}-${generatedAt}`}
      closeLabel={dictionary.actions.close || 'Close'}
      renderPreview={({ onLoad }) => <ExpenseReportPdfPreview {...pdfProps} onLoad={onLoad} />}
      actions={
        <ExpenseReportPdfDownloadLink {...pdfProps} fileName={fileName}>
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
        </ExpenseReportPdfDownloadLink>
      }
    />
  )
}

export default ExpenseReportPdfModal
