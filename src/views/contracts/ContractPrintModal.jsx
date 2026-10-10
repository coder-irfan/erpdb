'use client'

import { useEffect, useState } from 'react'

import Alert from '@mui/material/Alert'
import Button from '@mui/material/Button'

import { getContractDetail } from '@/actions/contracts'
import PdfPreviewModal from '@/components/pdf/PdfPreviewModal'

import { CrmContractPdfDownloadLink, CrmContractPdfPreview } from './CrmContractPdf'

const ContractPrintModal = ({ open, contractId, setup, locale, dictionary, technicalDictionary, other, onClose }) => {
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

  const title = other
    ? contract?.title || dictionary.print.officialAgreement
    : technicalDictionary?.documentTitle || dictionary.print.customerAgreement

  const fileName = `${contract?.contract_number || 'contract'}.pdf`.replace(/[<>:"/\\|?*]+/g, '-')
  const pdfProps = { contract, setup, locale, dictionary, technicalDictionary, other }

  return (
    <PdfPreviewModal
      open={open}
      onClose={onClose}
      title={title}
      icon='tabler-file-certificate'
      loading={!contract && !error}
      error={error ? <Alert severity='error'>{error}</Alert> : null}
      closeLabel={dictionary.actions.close || dictionary.actions.cancel}
      pageSize='A4'
      orientation='portrait'
      previewKey={contract?.id || contractId}
      renderPreview={({ onLoad }) =>
        contract ? (
          <CrmContractPdfPreview {...pdfProps} onLoad={onLoad} viewerStyle={{ backgroundColor: '#FFFFFF' }} />
        ) : null
      }
      actions={
        contract ? (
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
        ) : null
      }
    />
  )
}

export default ContractPrintModal
