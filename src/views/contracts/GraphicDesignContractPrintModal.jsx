'use client'

import { useEffect, useState } from 'react'

import { getContractDetail } from '@/actions/contracts'
import DirectPdfPrint from '@/components/print/DirectPdfPrint'

import { GraphicDesignContractDocument } from './GraphicDesignContractPdf'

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

  useEffect(() => {
    if (!open || !contractId) return undefined

    let active = true

    setContract(null)
    getContractDetail(contractId, { locale, scope: 'CUSTOMER', intent: 'print' }).then(result => {
      if (active && result.success) setContract(result.data)
    })

    return () => {
      active = false
    }
  }, [contractId, locale, open])

  return (
    <DirectPdfPrint
      open={open}
      printKey={contract?.id || contractId}
      onClose={onClose}
      document={
        contract ? (
          <GraphicDesignContractDocument
            contract={contract}
            setup={setup}
            labels={{
              ...technicalDictionary,
              phone: dictionary?.fields?.vendorPhone || technicalDictionary?.phone || 'Phone'
            }}
            deliverableLabels={deliverableLabels}
            locale={locale}
          />
        ) : null
      }
    />
  )
}

export default GraphicDesignContractPrintModal
