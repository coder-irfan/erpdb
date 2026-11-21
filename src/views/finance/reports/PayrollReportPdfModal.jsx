'use client'

import DirectPdfPrint from '@/components/print/DirectPdfPrint'

import PayrollReportPdf from './PayrollReportPdf'

const PayrollReportPdfModal = ({ open, onClose, ...pdfProps }) => (
  <DirectPdfPrint
    open={open}
    printKey={`${pdfProps.startDate}-${pdfProps.endDate}-${pdfProps.generatedAt}`}
    onClose={onClose}
    document={<PayrollReportPdf {...pdfProps} />}
  />
)

export default PayrollReportPdfModal
