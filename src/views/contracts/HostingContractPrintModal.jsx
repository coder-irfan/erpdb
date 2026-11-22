'use client'

import { useEffect, useState } from 'react'

import { getContractDetail } from '@/actions/contracts'
import DirectPdfPrint from '@/components/print/DirectPdfPrint'

import { HostingContractDocument } from './HostingContractPdf'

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
          <HostingContractDocument
            contract={contract}
            setup={setup}
            labels={{
              ...hostingDictionary,
              phone: dictionary?.fields?.vendorPhone || hostingDictionary?.phone || 'Phone'
            }}
            planLabels={planLabels}
            locale={locale}
          />
        ) : null
      }
    />
  )
}

export default HostingContractPrintModal
