'use client'

import Button from '@mui/material/Button'

import PdfPreviewModal from '@/components/pdf/PdfPreviewModal'

import { SalaryReportPdfDownloadLink, SalaryReportPdfPreview } from './SalaryReportPdf'

const SalaryReportPdfModal = ({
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
  const fileName = `salary-report-${startDate || 'report'}-${endDate || 'report'}.pdf`.replace(/[<>:"/\\|?*]+/g, '-')

  return (
    <PdfPreviewModal
      open={open}
      onClose={onClose}
      title={dictionary.tabs?.salary?.label || 'Salary / Payroll'}
      icon='tabler-users-dollar'
      pageSize='A4'
      orientation='landscape'
      previewKey={`${startDate}-${endDate}-${generatedAt}`}
      closeLabel={dictionary.actions.close || 'Close'}
      renderPreview={({ onLoad }) => <SalaryReportPdfPreview {...pdfProps} onLoad={onLoad} />}
      actions={
        <SalaryReportPdfDownloadLink {...pdfProps} fileName={fileName}>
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
        </SalaryReportPdfDownloadLink>
      }
    />
  )
}

export default SalaryReportPdfModal
