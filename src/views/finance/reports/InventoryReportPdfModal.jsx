'use client'

import Button from '@mui/material/Button'

import PdfPreviewModal from '@/components/pdf/PdfPreviewModal'

import { InventoryReportPdfDownloadLink, InventoryReportPdfPreview } from './InventoryReportPdf'

const InventoryReportPdfModal = ({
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
  const fileName = `inventory-report-${endDate || 'report'}.pdf`.replace(/[<>:"/\\|?*]+/g, '-')

  return (
    <PdfPreviewModal
      open={open}
      onClose={onClose}
      title={dictionary.tabs?.inventory?.label || 'Inventory'}
      icon='tabler-packages'
      pageSize='A4'
      orientation='landscape'
      previewKey={`${startDate}-${endDate}-${generatedAt}`}
      closeLabel={dictionary.actions.close || 'Close'}
      renderPreview={({ onLoad }) => <InventoryReportPdfPreview {...pdfProps} onLoad={onLoad} />}
      actions={
        <InventoryReportPdfDownloadLink {...pdfProps} fileName={fileName}>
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
        </InventoryReportPdfDownloadLink>
      }
    />
  )
}

export default InventoryReportPdfModal
