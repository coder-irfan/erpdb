'use client'

import Button from '@mui/material/Button'

import { MasterContractPdfDownloadLink, MasterContractPdfPreview } from '@/components/pdf/MasterContractPdf'
import PdfPreviewModal from '@/components/pdf/PdfPreviewModal'

import { buildStaffContractPdfProps } from './staffContractPdfProps'

const ContractPrintModal = ({ open, contract, setup, locale, dictionary, onClose }) => {
  if (!contract) return null

  const pdfProps = buildStaffContractPdfProps({ contract, setup, locale, dictionary })
  const fileName = `${contract.contract_number || 'staff-contract'}.pdf`

  return (
    <PdfPreviewModal
      open={open}
      onClose={onClose}
      title={pdfProps.documentTitle}
      icon='tabler-file-certificate'
      pageSize={pdfProps.pageSize}
      orientation='portrait'
      previewKey={contract.id}
      closeLabel={dictionary.actions.close || dictionary.actions.cancel}
      renderPreview={({ onLoad }) => (
        <MasterContractPdfPreview {...pdfProps} onLoad={onLoad} viewerStyle={{ backgroundColor: '#FFFFFF' }} />
      )}
      actions={
        <MasterContractPdfDownloadLink {...pdfProps} fileName={fileName}>
          {({ loading }) => (
            <Button
              component='span'
              variant='contained'
              disabled={loading}
              startIcon={<i className='tabler-download' />}
            >
              {loading ? 'Preparing PDF…' : dictionary.actions.printSavePdf || 'Download PDF'}
            </Button>
          )}
        </MasterContractPdfDownloadLink>
      }
    />
  )
}

export default ContractPrintModal
