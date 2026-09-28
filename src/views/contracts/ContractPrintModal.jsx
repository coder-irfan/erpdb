'use client'

import { useEffect, useState } from 'react'

import Alert from '@mui/material/Alert'
import Button from '@mui/material/Button'
import CircularProgress from '@mui/material/CircularProgress'
import Dialog from '@mui/material/Dialog'
import DialogActions from '@mui/material/DialogActions'
import DialogContent from '@mui/material/DialogContent'
import DialogTitle from '@mui/material/DialogTitle'
import { alpha, useTheme } from '@mui/material/styles'

import { getContractDetail } from '@/actions/contracts'

import { CrmContractPdfDownloadLink, CrmContractPdfPreview } from './CrmContractPdf'

const ContractPrintModal = ({ open, contractId, setup, locale, dictionary, other, onClose }) => {
  const [contract, setContract] = useState(null)
  const [error, setError] = useState('')
  const theme = useTheme()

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
    <Dialog
      open={open}
      onClose={onClose}
      fullWidth
      maxWidth='lg'
      PaperProps={{ sx: { borderRadius: 3, overflow: 'hidden' } }}
    >
      <DialogTitle
        className='flex items-center gap-3 px-5 py-4 sm:px-6'
        sx={{ borderBottom: 1, borderColor: 'divider', backgroundColor: alpha(theme.palette.primary.main, 0.08) }}
      >
        <span
          className='flex size-9 shrink-0 items-center justify-center rounded'
          style={{ backgroundColor: theme.palette.primary.main, color: theme.palette.primary.contrastText }}
        >
          <i className='tabler-file-certificate text-xl' />
        </span>
        <span className='min-w-0 truncate font-semibold'>{title}</span>
      </DialogTitle>
      <DialogContent
        dividers
        className='flex flex-col gap-4 p-4 sm:p-6'
        sx={{ height: '74vh', backgroundColor: 'background.default' }}
      >
        {error ? (
          <Alert severity='error'>{error}</Alert>
        ) : contract ? (
          <div className='min-h-0 flex-1 overflow-hidden rounded border border-divider bg-white shadow-sm'>
            <CrmContractPdfPreview {...pdfProps} viewerStyle={{ backgroundColor: '#FFFFFF' }} />
          </div>
        ) : (
          <div className='flex min-h-80 items-center justify-center'>
            <CircularProgress />
          </div>
        )}
      </DialogContent>
      <DialogActions className='gap-2 px-4 py-4 sm:px-6'>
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
                {loading ? 'Preparing PDF...' : dictionary.actions.printSavePdf || dictionary.actions.printDocument}
              </Button>
            )}
          </CrmContractPdfDownloadLink>
        ) : null}
      </DialogActions>
    </Dialog>
  )
}

export default ContractPrintModal
