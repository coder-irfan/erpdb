'use client'

import { useEffect, useState } from 'react'

import { getContractDetail } from '@/actions/contracts'
import DirectPdfPrint from '@/components/print/DirectPdfPrint'

import CrmContractPdf from './CrmContractPdf'

const ContractPrintModal = ({ open, contractId, setup, locale, dictionary, technicalDictionary, other, onClose }) => {
  const [contract, setContract] = useState(null)

  useEffect(() => {
    if (!open || !contractId) return undefined

    let active = true

    setContract(null)
    getContractDetail(contractId, { locale, scope: other ? 'OTHERS' : 'CUSTOMER', intent: 'print' }).then(result => {
      if (active && result.success) setContract(result.data)
    })

    return () => {
      active = false
    }
  }, [contractId, locale, open, other])

  return (
    <DirectPdfPrint
      open={open}
      printKey={contract?.id || contractId}
      onClose={onClose}
      document={
        contract ? (
          <CrmContractPdf
            contract={contract}
            setup={setup}
            locale={locale}
            dictionary={dictionary}
            technicalDictionary={technicalDictionary}
            other={other}
          />
        ) : null
      }
    />
  )
}

export default ContractPrintModal
