'use client'

import Button from '@mui/material/Button'

import PdfPreviewModal from '@/components/pdf/PdfPreviewModal'

import { IncomeReportPdfDownloadLink, IncomeReportPdfPreview } from './IncomeReportPdf'

const IncomeReportPdfModal = ({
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
  sectionTitle,
  section,
  onClose
}) => {
  const pdfProps = { rows, summary, setup, locale, dictionary, startDate, endDate, displayCurrency, generatedAt, sectionTitle, section }
  const print = dictionary.print || {}
  const fileName = `income-report-${startDate || 'report'}-${endDate || 'report'}.pdf`.replace(/[<>:"/\\|?*]+/g, '-')

  return (
    <PdfPreviewModal
      open={open}
      onClose={onClose}
      title={dictionary.tabs?.income?.label || 'Income'}
      icon='tabler-report-money'
      pageSize='A4'
      orientation='landscape'
      previewKey={`${startDate}-${endDate}-${generatedAt}`}
      closeLabel={dictionary.actions.close || 'Close'}
      renderPreview={({ onLoad }) => <IncomeReportPdfPreview {...pdfProps} onLoad={onLoad} />}
      actions={
        <IncomeReportPdfDownloadLink {...pdfProps} fileName={fileName}>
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
        </IncomeReportPdfDownloadLink>
      }
    />
  )
}

export default IncomeReportPdfModal
