'use client'

import Button from '@mui/material/Button'

import PdfPreviewModal from '@/components/pdf/PdfPreviewModal'

import { AttendanceReportPdfDownloadLink, AttendanceReportPdfPreview } from './AttendanceReportPdf'

const AttendanceReportPdfModal = ({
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

  const fileName = `attendance-absenteeism-${startDate || 'report'}-${endDate || 'report'}.pdf`.replace(
    /[<>:"/\\|?*]+/g,
    '-'
  )

  return (
    <PdfPreviewModal
      open={open}
      onClose={onClose}
      title={dictionary.tabs?.attendance?.label || 'Attendance & Absenteeism Report'}
      icon='tabler-calendar-stats'
      pageSize='A4'
      orientation='landscape'
      previewKey={`${startDate}-${endDate}-${generatedAt}`}
      closeLabel={labels.close || 'Close'}
      renderPreview={({ onLoad }) => <AttendanceReportPdfPreview {...pdfProps} onLoad={onLoad} />}
      actions={
        <AttendanceReportPdfDownloadLink {...pdfProps} fileName={fileName}>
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
        </AttendanceReportPdfDownloadLink>
      }
    />
  )
}

export default AttendanceReportPdfModal
