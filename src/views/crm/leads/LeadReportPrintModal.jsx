'use client'

import Button from '@mui/material/Button'
import CircularProgress from '@mui/material/CircularProgress'

import PrintPreviewModal from '@/components/print/PrintPreviewModal'

import { LeadReportPdfDownloadLink, LeadReportPdfPreview } from './LeadReportPdf'

const LeadReportPrintModal = ({ open, loading, onClose, ...props }) => {
  if (!open) return null

  const print = props.dictionary.print || {}

  const fileName = `leads-report-${props.fromDate || props.dateRange || 'report'}-${props.toDate || 'all'}.pdf`.replace(
    /[<>:"/\\|?*]+/g,
    '-'
  )

  return (
    <PrintPreviewModal
      open={open}
      onClose={onClose}
      title={print.title || 'Leads Report'}
      description={print.reportPeriod || 'Lead Creation Date Range'}
      closeLabel={props.dictionary.actions.cancel || 'Close'}
      landscape
      actionsPosition='footer'
      contentClassName='p-0 sm:p-0'
      actions={
        !loading && (
          <LeadReportPdfDownloadLink {...props} fileName={fileName}>
            {({ loading: preparing }) => (
              <Button component='span' variant='contained' disabled={preparing} startIcon={<i className='tabler-download' />}>
                {preparing ? print.preparingPdf || 'Preparing PDF…' : print.downloadPdf || 'Download PDF'}
              </Button>
            )}
          </LeadReportPdfDownloadLink>
        )
      }
    >
      {loading ? (
        <div className='flex min-h-[58vh] items-center justify-center' aria-live='polite'>
          <CircularProgress size={36} />
        </div>
      ) : (
        <div className='h-[70vh] min-h-[560px]'>
          <LeadReportPdfPreview {...props} />
        </div>
      )}
    </PrintPreviewModal>
  )
}

export default LeadReportPrintModal
