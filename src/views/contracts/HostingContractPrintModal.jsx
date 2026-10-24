'use client'

import { useEffect, useState } from 'react'

import Alert from '@mui/material/Alert'
import Button from '@mui/material/Button'

import { getContractDetail } from '@/actions/contracts'
import PdfPreviewModal from '@/components/pdf/PdfPreviewModal'

import { HostingContractPdfDownloadLink, HostingContractPdfPreview } from './HostingContractPdf'

const HostingContractPrintModal = ({
  open,
  contractId,
  setup,
  locale,
  dictionary,
  hostingDictionary,
  planLabels,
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

  const fileName = `${contract?.contract_number || 'hosting-domain-contract'}.pdf`.replace(/[<>:"/\\|?*]+/g, '-')
  const pdfProps = { contract, setup, labels: hostingDictionary, planLabels, locale }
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
      title={hostingDictionary.documentTitle}
      icon='tabler-server'
      loading={!contract && !previewError}
      error={previewError ? <Alert severity='error'>{previewError}</Alert> : null}
      closeLabel={dictionary.actions.close || dictionary.actions.cancel}
      pageSize='A4'
      orientation='portrait'
      previewKey={contract?.id || contractId}
      onPreviewError={handlePdfError}
      renderPreview={({ onLoad, onError }) =>
        contract && !pdfError ? (
          <HostingContractPdfPreview
            {...pdfProps}
            onLoad={handlePdfLoad(onLoad)}
            onError={onError}
            viewerStyle={{ backgroundColor: '#fff' }}
          />
        ) : null
      }
      actions={
        contract && !pdfError ? (
          <HostingContractPdfDownloadLink {...pdfProps} fileName={fileName}>
            {({ loading }) => (
              <Button
                component='span'
                variant='contained'
                disabled={loading}
                startIcon={<i className='tabler-download' />}
              >
                {loading
                  ? hostingDictionary.preparingPdf
                  : dictionary.actions.printSavePdf || dictionary.actions.printDocument || 'Print Contract'}
              </Button>
            )}
          </HostingContractPdfDownloadLink>
        ) : null
      }
    />
  )
}

export default HostingContractPrintModal
