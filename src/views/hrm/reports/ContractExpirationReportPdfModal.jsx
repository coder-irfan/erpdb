'use client'

import Button from '@mui/material/Button'

import PdfPreviewModal from '@/components/pdf/PdfPreviewModal'

import {
  ContractExpirationReportPdfDownloadLink,
  ContractExpirationReportPdfPreview
} from './ContractExpirationReportPdf'

const ContractExpirationReportPdfModal = ({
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

  const fileName = `contract-expirations-${startDate || 'report'}-${endDate || 'report'}.pdf`.replace(
    /[<>:"/\\|?*]+/g,
    '-'
  )

  return (
    <PdfPreviewModal
      open={open}
      onClose={onClose}
      title={dictionary.tabs?.contracts?.label || 'Contract Expirations Report'}
      icon='tabler-file-time'
      pageSize='A4'
      orientation='landscape'
      previewKey={`${startDate}-${endDate}-${generatedAt}`}
      closeLabel={labels.close || 'Close'}
      renderPreview={({ onLoad }) => <ContractExpirationReportPdfPreview {...pdfProps} onLoad={onLoad} />}
      actions={
        <ContractExpirationReportPdfDownloadLink {...pdfProps} fileName={fileName}>
          {({ loading }) => (
            <Button
              component='span'
              variant='contained'
              disabled={loading}
              startIcon={<i className='tabler-download' />}
            >
              {loading ? labels.preparingPdf || 'Preparing PDF…' : labels.downloadPdf || 'Download PDF'}
            </Button>
          )}
        </ContractExpirationReportPdfDownloadLink>
      }
    />
  )
}

export default ContractExpirationReportPdfModal
