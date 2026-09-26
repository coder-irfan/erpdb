'use client'

import Button from '@mui/material/Button'
import Dialog from '@mui/material/Dialog'
import DialogActions from '@mui/material/DialogActions'
import DialogContent from '@mui/material/DialogContent'
import DialogTitle from '@mui/material/DialogTitle'

import { TimesheetReportPdfDownloadLink, TimesheetReportPdfPreview } from './TimesheetReportPdf'

const TimesheetPrintModal = ({ open, staff, records, period, reportDate, setup, locale, dictionary, onClose }) => {
  if (!records) return null

  const reference = reportDate || period
  const pdfProps = { staff, records, period, reportDate, setup, locale, dictionary }
  const fileName = `timesheet-${staff?.full_name || 'staff-report'}-${reference || 'report'}.pdf`.replace(/[<>:"/\\|?*]+/g, '-')

  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth='xl'>
      <DialogTitle>{staff ? dictionary.print.individualTitle : dictionary.print.title}</DialogTitle>
      <DialogContent dividers sx={{ height: '76vh', padding: 2, backgroundColor: '#fff' }}>
        <div className='size-full overflow-hidden rounded border border-divider bg-white'>
          <TimesheetReportPdfPreview {...pdfProps} />
        </div>
      </DialogContent>
      <DialogActions className='px-4 py-4'>
        <Button color='secondary' variant='tonal' onClick={onClose}>{dictionary.actions.cancel}</Button>
        <TimesheetReportPdfDownloadLink {...pdfProps} fileName={fileName}>
          {({ loading }) => (
            <Button component='span' variant='contained' disabled={loading} startIcon={<i className='tabler-download' />}>
              {loading ? dictionary.print.preparingPdf : dictionary.print.downloadPdf}
            </Button>
          )}
        </TimesheetReportPdfDownloadLink>
      </DialogActions>
    </Dialog>
  )
}

export default TimesheetPrintModal
