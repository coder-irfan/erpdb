'use client'

import { useEffect, useState } from 'react'

import Alert from '@mui/material/Alert'
import Button from '@mui/material/Button'
import CircularProgress from '@mui/material/CircularProgress'
import Dialog from '@mui/material/Dialog'
import DialogActions from '@mui/material/DialogActions'
import DialogContent from '@mui/material/DialogContent'
import DialogTitle from '@mui/material/DialogTitle'

import { getContractDetail } from '@/actions/contracts'

import { CrmContractPdfDownloadLink, CrmContractPdfPreview } from './CrmContractPdf'

const ContractPrintModal = ({ open, contractId, setup, locale, dictionary, other, onClose }) => {
  const [contract, setContract] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!open || !contractId) return undefined

    let active = true

    setContract(null)
    setError('')
    getContractDetail(contractId, { locale, scope: other ? 'OTHERS' : 'CUSTOMER', intent: 'print' }).then(result => {
      if (!active) return
      if (result.success) setContract(result.data)
      else setError(result.error || dictionary.messages.loadFailed)
    })

    return () => {
      active = false
    }
  }, [contractId, dictionary.messages.loadFailed, locale, open, other])

  const title = other ? contract?.title || dictionary.print.officialAgreement : dictionary.print.customerAgreement
  const fileName = `${contract?.contract_number || 'contract'}.pdf`.replace(/[<>:"/\\|?*]+/g, '-')
  const pdfProps = { contract, setup, locale, dictionary, other }

  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth='xl'>
      <DialogTitle>{title}</DialogTitle>
      <DialogContent dividers sx={{ height: '76vh', padding: 2, backgroundColor: '#fff' }}>
        {error ? (
          <Alert severity='error'>{error}</Alert>
        ) : contract ? (
          <div className='size-full overflow-hidden rounded border border-divider bg-white'>
            <CrmContractPdfPreview {...pdfProps} />
          </div>
        ) : (
          <div className='flex min-h-80 items-center justify-center'>
            <CircularProgress />
          </div>
        )}
      </DialogContent>
      <DialogActions className='px-4 py-4'>
        <Button color='secondary' variant='tonal' onClick={onClose}>
          {dictionary.actions.cancel}
        </Button>
        {contract ? (
          <CrmContractPdfDownloadLink {...pdfProps} fileName={fileName}>
            {({ loading }) => (
              <Button
                component='span'
                variant='contained'
                disabled={loading}
                startIcon={<i className='tabler-download' />}
              >
                {loading ? 'Preparing PDF...' : dictionary.actions.printDocument}
              </Button>
            )}
          </CrmContractPdfDownloadLink>
        ) : null}
      </DialogActions>
    </Dialog>
  )
}

export default ContractPrintModal
