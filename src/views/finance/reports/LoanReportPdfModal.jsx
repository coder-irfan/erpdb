'use client'

import DirectPdfPrint from '@/components/print/DirectPdfPrint'

import LoanReportPdf from './LoanReportPdf'

const LoanReportPdfModal = ({ open, onClose, ...pdfProps }) => (
  <DirectPdfPrint
    open={open}
    printKey={`${pdfProps.startDate}-${pdfProps.endDate}-${pdfProps.generatedAt}`}
    onClose={onClose}
    document={<LoanReportPdf {...pdfProps} />}
  />
)

export default LoanReportPdfModal
