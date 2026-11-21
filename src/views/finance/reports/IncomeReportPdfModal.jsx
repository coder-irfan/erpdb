'use client'

import DirectPdfPrint from '@/components/print/DirectPdfPrint'

import IncomeReportPdf from './IncomeReportPdf'

const IncomeReportPdfModal = ({ open, onClose, ...pdfProps }) => (
  <DirectPdfPrint
    open={open}
    printKey={`${pdfProps.startDate}-${pdfProps.endDate}-${pdfProps.generatedAt}`}
    onClose={onClose}
    document={<IncomeReportPdf {...pdfProps} />}
  />
)

export default IncomeReportPdfModal
