'use client'

import Button from '@mui/material/Button'

import PdfPreviewModal from '@/components/pdf/PdfPreviewModal'

import { TimesheetReportPdfDownloadLink, TimesheetReportPdfPreview } from './TimesheetReportPdf'

const TimesheetPrintModal = ({ open, staff, records, period, reportDate, setup, locale, dictionary, onClose }) => {
  if (!records) return null

  const reference = reportDate || period

  const pdfProps = { staff, records, period, reportDate, setup, locale, dictionary }

  const fileName = `timesheet-${staff?.full_name || 'staff-report'}-${reference || 'report'}.pdf`.replace(
    /[<>:"/\\|?*]+/g,
    '-'
  )

  return (
    <PdfPreviewModal
      open={open}
      onClose={onClose}
      title={staff ? dictionary.print.individualTitle : dictionary.print.title}
      icon='tabler-calendar-time'
      pageSize='A4'
      orientation='landscape'
      previewKey={`${staff?.id || 'all'}-${reference || 'report'}`}
      closeLabel={dictionary.actions.close || dictionary.actions.cancel}
      renderPreview={({ onLoad }) => <TimesheetReportPdfPreview {...pdfProps} onLoad={onLoad} />}
      actions={
        <TimesheetReportPdfDownloadLink {...pdfProps} fileName={fileName}>
          {({ loading }) => (
            <Button
              component='span'
              variant='contained'
              disabled={loading}
              startIcon={<i className='tabler-download' />}
            >
              {loading ? dictionary.print.preparingPdf : dictionary.print.downloadPdf}
            </Button>
          )}
        </TimesheetReportPdfDownloadLink>
      }
    />
  )
}

export default TimesheetPrintModal
