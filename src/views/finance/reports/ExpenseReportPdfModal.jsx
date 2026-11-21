'use client'

import DirectPdfPrint from '@/components/print/DirectPdfPrint'

import ExpenseReportPdf from './ExpenseReportPdf'

const ExpenseReportPdfModal = ({ open, onClose, ...pdfProps }) => (
  <DirectPdfPrint
    open={open}
    printKey={`${pdfProps.startDate}-${pdfProps.endDate}-${pdfProps.generatedAt}`}
    onClose={onClose}
    document={<ExpenseReportPdf {...pdfProps} />}
  />
)

export default ExpenseReportPdfModal
