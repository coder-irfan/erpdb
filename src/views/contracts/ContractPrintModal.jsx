'use client'

import { Component, useEffect, useState } from 'react'

import Alert from '@mui/material/Alert'
import Button from '@mui/material/Button'

import { getContractDetail } from '@/actions/contracts'
import PdfPreviewModal from '@/components/pdf/PdfPreviewModal'

import { CrmContractPdfDownloadLink, CrmContractPdfPreview } from './CrmContractPdf'

class PdfRenderBoundary extends Component {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  componentDidCatch(error) {
    this.props.onError?.(error)
  }

  render() {
    return this.state.failed ? null : this.props.children
  }
}

const ContractPrintModal = ({ open, contractId, setup, locale, dictionary, technicalDictionary, other, onClose }) => {
  const [contract, setContract] = useState(null)
  const [error, setError] = useState('')
  const [pdfError, setPdfError] = useState('')
  const [pdfReady, setPdfReady] = useState(false)

  useEffect(() => {
    if (!open || !contractId) return undefined

    let active = true

    setContract(null)
    setError('')
    setPdfError('')
    setPdfReady(false)
    getContractDetail(contractId, { locale, scope: other ? 'OTHERS' : 'CUSTOMER', intent: 'print' }).then(result => {
      if (!active) return
      if (result.success) setContract(result.data)
      else setError(result.error || dictionary.messages.loadFailed)
    })

    return () => {
      active = false
    }
  }, [contractId, dictionary.messages.loadFailed, locale, open, other])

  useEffect(() => {
    if (!open || !contract || pdfError || pdfReady) return undefined

    const timeout = setTimeout(
      () => setPdfError(dictionary.messages.pdfPreviewFailed || dictionary.messages.operationFailed),
      20000
    )

    return () => clearTimeout(timeout)
  }, [contract, dictionary.messages.operationFailed, dictionary.messages.pdfPreviewFailed, open, pdfError, pdfReady])

  const title = other
    ? contract?.title || dictionary.print.officialAgreement
    : technicalDictionary?.documentTitle || dictionary.print.customerAgreement

  const fileName = `${contract?.contract_number || 'contract'}.pdf`.replace(/[<>:"/\\|?*]+/g, '-')
  const pdfProps = { contract, setup, locale, dictionary, technicalDictionary, other }
  const previewError = error || pdfError
  const handlePdfError = () => setPdfError(dictionary.messages.pdfPreviewFailed || dictionary.messages.operationFailed)

  const handlePdfLoad = onLoad => () => {
    setPdfReady(true)
    onLoad?.()
  }

  return (
    <PdfPreviewModal
      open={open}
      onClose={onClose}
      title={title}
      icon='tabler-file-certificate'
      loading={!contract && !previewError}
      error={previewError ? <Alert severity='error'>{previewError}</Alert> : null}
      closeLabel={dictionary.actions.close || dictionary.actions.cancel}
      pageSize='A4'
      orientation='portrait'
      previewKey={contract?.id || contractId}
      onPreviewError={handlePdfError}
      renderPreview={({ onLoad }) =>
        contract && !pdfError ? (
          <PdfRenderBoundary onError={handlePdfError}>
            <CrmContractPdfPreview
              {...pdfProps}
              onLoad={handlePdfLoad(onLoad)}
              onError={handlePdfError}
              viewerStyle={{ backgroundColor: '#FFFFFF' }}
            />
          </PdfRenderBoundary>
        ) : null
      }
      actions={
        contract && !pdfError ? (
          <CrmContractPdfDownloadLink {...pdfProps} fileName={fileName}>
            {({ loading }) => (
              <Button
                component='span'
                variant='contained'
                disabled={loading}
                startIcon={<i className='tabler-download' />}
              >
                {loading
                  ? dictionary.common.loading
                  : dictionary.actions.printSavePdf || dictionary.actions.printDocument || 'Print Contract'}
              </Button>
            )}
          </CrmContractPdfDownloadLink>
        ) : null
      }
    />
  )
}

export default ContractPrintModal
