'use client'

import { useEffect, useState } from 'react'

import Alert from '@mui/material/Alert'
import Button from '@mui/material/Button'

import { getContractDetail } from '@/actions/contracts'
import PdfPreviewModal from '@/components/pdf/PdfPreviewModal'

import { GraphicDesignContractPdfDownloadLink, GraphicDesignContractPdfPreview } from './GraphicDesignContractPdf'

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
  const [loadError, setLoadError] = useState('')
  const [pdfError, setPdfError] = useState('')
  const [pdfReady, setPdfReady] = useState(false)

  useEffect(() => {
    if (!open || !contractId) return undefined
    let active = true

    setContract(null)
    setLoadError('')
    setPdfError('')
    setPdfReady(false)
    getContractDetail(contractId, { locale, scope: 'CUSTOMER', intent: 'print' }).then(result => {
      if (!active) return
      if (result.success) setContract(result.data)
      else setLoadError(result.error || dictionary.messages.loadFailed)
    })

    return () => {
      active = false
    }
  }, [contractId, dictionary.messages.loadFailed, locale, open])

  useEffect(() => {
    if (!open || !contract || pdfError || pdfReady) return undefined

    const timeout = setTimeout(
      () => setPdfError(dictionary.messages.pdfPreviewFailed || dictionary.messages.operationFailed),
      20000
    )

    return () => clearTimeout(timeout)
  }, [contract, dictionary.messages.operationFailed, dictionary.messages.pdfPreviewFailed, open, pdfError, pdfReady])

  const fileName = `${contract?.contract_number || 'graphic-design-contract'}.pdf`.replace(/[<>:"/\\|?*]+/g, '-')
  const pdfProps = { contract, setup, labels: technicalDictionary, deliverableLabels, locale }
  const previewError = loadError || pdfError
  const handlePdfError = () => setPdfError(dictionary.messages.pdfPreviewFailed || dictionary.messages.operationFailed)

  const handlePdfLoad = onLoad => () => {
    setPdfReady(true)
    onLoad?.()
  }

  return (
    <PdfPreviewModal
      open={open}
      onClose={onClose}
      title={technicalDictionary.documentTitle}
      icon='tabler-palette'
      loading={!contract && !previewError}
      error={previewError ? <Alert severity='error'>{previewError}</Alert> : null}
      closeLabel={dictionary.actions.close || dictionary.actions.cancel}
      pageSize='A4'
      orientation='portrait'
      previewKey={contract?.id || contractId}
      onPreviewError={handlePdfError}
      renderPreview={({ onLoad, onError }) =>
        contract && !pdfError ? (
          <GraphicDesignContractPdfPreview
            {...pdfProps}
            onLoad={handlePdfLoad(onLoad)}
            onError={onError}
            viewerStyle={{ backgroundColor: '#fff' }}
          />
        ) : null
      }
      actions={
        contract && !pdfError ? (
          <GraphicDesignContractPdfDownloadLink {...pdfProps} fileName={fileName}>
            {({ loading }) => (
              <Button
                component='span'
                variant='contained'
                disabled={loading}
                startIcon={<i className='tabler-download' />}
              >
                {loading
                  ? technicalDictionary.preparingPdf
                  : dictionary.actions.printSavePdf || dictionary.actions.printDocument || 'Print Contract'}
              </Button>
            )}
          </GraphicDesignContractPdfDownloadLink>
        ) : null
      }
    />
  )
}

export default GraphicDesignContractPrintModal
