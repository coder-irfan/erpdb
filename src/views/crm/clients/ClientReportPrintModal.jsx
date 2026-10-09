'use client'

import Button from '@mui/material/Button'
import CircularProgress from '@mui/material/CircularProgress'

import PrintPreviewModal from '@/components/print/PrintPreviewModal'

import { ClientReportPdfDownloadLink, ClientReportPdfPreview } from './ClientReportPdf'

const ClientReportPrintModal = ({ open, loading, onClose, ...props }) => {
  if (!open) return null

  const print = props.dictionary.print || {}

  const fileName = `clients-report-${props.fromDate || props.dateRange || 'report'}-${props.toDate || 'all'}.pdf`.replace(
    /[<>:"/\\|?*]+/g,
    '-'
  )

  return (
    <PrintPreviewModal
      open={open}
      onClose={onClose}
      title={print.title || 'Clients Report'}
      description={print.reportPeriod || 'Client Creation Date Range'}
      closeLabel={props.dictionary.actions.close || 'Close'}
      landscape
      actionsPosition='footer'
      contentClassName='p-0 sm:p-0'
      actions={
        !loading && (
          <ClientReportPdfDownloadLink {...props} fileName={fileName}>
            {({ loading: preparing }) => (
              <Button component='span' variant='contained' disabled={preparing} startIcon={<i className='tabler-download' />}>
                {preparing ? print.preparingPdf || 'Preparing PDF…' : print.downloadPdf || 'Download PDF'}
              </Button>
            )}
          </ClientReportPdfDownloadLink>
        )
      }
    >
      {loading ? (
        <div className='flex min-h-[58vh] items-center justify-center' aria-live='polite'>
          <CircularProgress size={36} />
        </div>
      ) : (
        <div className='h-[70vh] min-h-[560px]'>
          <ClientReportPdfPreview {...props} />
        </div>
      )}
    </PrintPreviewModal>
  )
}

export default ClientReportPrintModal
