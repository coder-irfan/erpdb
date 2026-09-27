'use client'

import Button from '@mui/material/Button'
import Dialog from '@mui/material/Dialog'
import DialogActions from '@mui/material/DialogActions'
import DialogContent from '@mui/material/DialogContent'
import DialogTitle from '@mui/material/DialogTitle'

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
    <Dialog open={open} onClose={onClose} fullWidth maxWidth='xl'>
      <DialogTitle>{dictionary.tabs?.attendance?.label || 'Attendance & Absenteeism Report'}</DialogTitle>
      <DialogContent dividers sx={{ height: '76vh', padding: 2, backgroundColor: '#fff' }}>
        <div className='size-full overflow-hidden rounded border border-divider bg-white'>
          <AttendanceReportPdfPreview {...pdfProps} />
        </div>
      </DialogContent>
      <DialogActions className='px-4 py-4'>
        <Button color='secondary' variant='tonal' onClick={onClose}>
          {labels.close || 'Close'}
        </Button>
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
      </DialogActions>
    </Dialog>
  )
}

export default AttendanceReportPdfModal
