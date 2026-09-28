'use client'

import Button from '@mui/material/Button'

import PdfPreviewModal from '@/components/pdf/PdfPreviewModal'

import { LeaveBalanceReportPdfDownloadLink, LeaveBalanceReportPdfPreview } from './LeaveBalanceReportPdf'

const LeaveBalanceReportPdfModal = ({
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

  const fileName = `leave-balances-${startDate || 'report'}-${endDate || 'report'}.pdf`.replace(/[<>:"/\\|?*]+/g, '-')

  return (
    <PdfPreviewModal
      open={open}
      onClose={onClose}
      title={dictionary.tabs?.leaves?.label || 'Leave Balances Report'}
      icon='tabler-calendar-heart'
      pageSize='A4'
      orientation='landscape'
      previewKey={`${startDate}-${endDate}-${generatedAt}`}
      closeLabel={labels.close || 'Close'}
      renderPreview={({ onLoad }) => <LeaveBalanceReportPdfPreview {...pdfProps} onLoad={onLoad} />}
      actions={
        <LeaveBalanceReportPdfDownloadLink {...pdfProps} fileName={fileName}>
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
        </LeaveBalanceReportPdfDownloadLink>
      }
    />
  )
}

export default LeaveBalanceReportPdfModal
