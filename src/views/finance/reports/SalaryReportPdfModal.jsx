'use client'

import DirectPdfPrint from '@/components/print/DirectPdfPrint'

import SalaryReportPdf from './SalaryReportPdf'

const SalaryReportPdfModal = ({ open, onClose, ...pdfProps }) => (
  <DirectPdfPrint
    open={open}
    printKey={`${pdfProps.startDate}-${pdfProps.endDate}-${pdfProps.generatedAt}`}
    onClose={onClose}
    document={<SalaryReportPdf {...pdfProps} />}
  />
)

export default SalaryReportPdfModal
