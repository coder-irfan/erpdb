'use client'

import { useEffect, useState } from 'react'

import Alert from '@mui/material/Alert'
import Button from '@mui/material/Button'

import { getContractDetail } from '@/actions/contracts'
import PdfPreviewModal from '@/components/pdf/PdfPreviewModal'

import { HostingContractPdfDownloadLink, HostingContractPdfPreview } from './HostingContractPdf'

const HostingContractPrintModal = ({ open, contractId, setup, locale, dictionary, hostingDictionary, planLabels, onClose }) => {
  const [contract, setContract] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!open || !contractId) return undefined
    let active = true

    setContract(null)
    setError('')
    getContractDetail(contractId, { locale, scope: 'CUSTOMER', intent: 'print' }).then(result => {
      if (!active) return
      if (result.success) setContract(result.data)
      else setError(result.error || dictionary.messages.loadFailed)
    })

    return () => { active = false }
  }, [contractId, dictionary.messages.loadFailed, locale, open])

  const fileName = `${contract?.contract_number || 'hosting-domain-contract'}.pdf`.replace(/[<>:"/\\|?*]+/g, '-')
  const pdfProps = { contract, setup, labels: hostingDictionary, planLabels, locale }

  return <PdfPreviewModal open={open} onClose={onClose} title={hostingDictionary.documentTitle} icon='tabler-server' loading={!contract && !error} error={error ? <Alert severity='error'>{error}</Alert> : null} closeLabel={dictionary.actions.close || dictionary.actions.cancel} pageSize='A4' orientation='portrait' previewKey={contract?.id || contractId} renderPreview={() => contract ? <HostingContractPdfPreview {...pdfProps} viewerProps={{ style: { backgroundColor: '#fff' } }} /> : null} actions={contract ? <HostingContractPdfDownloadLink {...pdfProps} fileName={fileName}>{({ loading }) => <Button component='span' variant='contained' disabled={loading} startIcon={<i className='tabler-download' />}>{loading ? hostingDictionary.preparingPdf : dictionary.actions.printSavePdf}</Button>}</HostingContractPdfDownloadLink> : null} />
}

export default HostingContractPrintModal
