'use client'

import DirectPdfPrint from '@/components/print/DirectPdfPrint'
import MasterContractPdf from '@/components/pdf/MasterContractPdf'

import { buildStaffContractPdfProps } from './staffContractPdfProps'

const ContractPrintModal = ({ open, contract, setup, locale, dictionary, onClose }) => {
  if (!contract) return null

  const pdfProps = buildStaffContractPdfProps({ contract, setup, locale, dictionary })

  return (
    <DirectPdfPrint
      open={open}
      printKey={contract.id}
      onClose={onClose}
      document={<MasterContractPdf {...pdfProps} />}
    />
  )
}

export default ContractPrintModal
