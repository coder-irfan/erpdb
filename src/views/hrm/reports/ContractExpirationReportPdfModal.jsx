'use client'

import DirectPdfPrint from '@/components/print/DirectPdfPrint'

import ContractExpirationReportPdf from './ContractExpirationReportPdf'

const ContractExpirationReportPdfModal = ({ open, onClose, ...pdfProps }) => (
  <DirectPdfPrint
    open={open}
    printKey={`${pdfProps.startDate}-${pdfProps.endDate}-${pdfProps.generatedAt}`}
    onClose={onClose}
    document={<ContractExpirationReportPdf {...pdfProps} />}
  />
)

export default ContractExpirationReportPdfModal
