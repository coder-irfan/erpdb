'use client'

import { useEffect, useState } from 'react'

import Alert from '@mui/material/Alert'
import Button from '@mui/material/Button'

import { getContractDetail } from '@/actions/contracts'
import PdfPreviewModal from '@/components/pdf/PdfPreviewModal'

import {
  GraphicDesignContractPdfDownloadLink,
  GraphicDesignContractPdfPreview
} from './GraphicDesignContractPdf'

const GraphicDesignContractPrintModal = ({
  open,
  contractId,
  setup,
  locale,
  dictionary,
  technicalDictionary,
  deliverableLabels = {},
  onClose
}) => {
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

  const fileName = `${contract?.contract_number || 'graphic-design-contract'}.pdf`.replace(/[<>:"/\\|?*]+/g, '-')
  const pdfProps = { contract, setup, labels: technicalDictionary, deliverableLabels, locale }

  return <PdfPreviewModal open={open} onClose={onClose} title={technicalDictionary.documentTitle} icon='tabler-palette' loading={!contract && !error} error={error ? <Alert severity='error'>{error}</Alert> : null} closeLabel={dictionary.actions.close || dictionary.actions.cancel} pageSize='A4' orientation='portrait' previewKey={contract?.id || contractId} renderPreview={({ onLoad }) => contract ? <GraphicDesignContractPdfPreview {...pdfProps} onLoad={onLoad} viewerStyle={{ backgroundColor: '#fff' }} /> : null} actions={contract ? <GraphicDesignContractPdfDownloadLink {...pdfProps} fileName={fileName}>{({ loading }) => <Button component='span' variant='contained' disabled={loading} startIcon={<i className='tabler-download' />}>{loading ? technicalDictionary.preparingPdf : dictionary.actions.printSavePdf}</Button>}</GraphicDesignContractPdfDownloadLink> : null} />
}

export default GraphicDesignContractPrintModal
