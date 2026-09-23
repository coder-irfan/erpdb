'use client'

import Button from '@mui/material/Button'
import Dialog from '@mui/material/Dialog'
import DialogActions from '@mui/material/DialogActions'
import DialogContent from '@mui/material/DialogContent'
import DialogTitle from '@mui/material/DialogTitle'

import { MasterContractPdfDownloadLink, MasterContractPdfPreview } from '@/components/pdf/MasterContractPdf'

import { buildStaffContractPdfProps } from './staffContractPdfProps'

const ContractPrintModal = ({ open, contract, setup, locale, dictionary, onClose }) => {
  if (!contract) return null

  const pdfProps = buildStaffContractPdfProps({ contract, setup, locale })
  const fileName = `${contract.contract_number || 'staff-contract'}.pdf`

  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth='lg'>
      <DialogTitle>{pdfProps.documentTitle}</DialogTitle>
      <DialogContent dividers sx={{ height: '74vh', backgroundColor: '#FFFFFF', p: 0 }}>
        <MasterContractPdfPreview {...pdfProps} viewerStyle={{ backgroundColor: '#FFFFFF' }} />
      </DialogContent>
      <DialogActions>
        <Button color='secondary' variant='tonal' onClick={onClose}>
          {dictionary.actions.close || dictionary.actions.cancel}
        </Button>
        <MasterContractPdfDownloadLink {...pdfProps} fileName={fileName}>
          {({ loading }) => (
            <Button component='span' variant='contained' disabled={loading} startIcon={<i className='tabler-download' />}>
              {loading ? 'Preparing PDF…' : dictionary.actions.printSavePdf || 'Download PDF'}
            </Button>
          )}
        </MasterContractPdfDownloadLink>
      </DialogActions>
    </Dialog>
  )
}

export default ContractPrintModal
