'use client'

import DirectPdfPrint from '@/components/print/DirectPdfPrint'

import LeaveBalanceReportPdf from './LeaveBalanceReportPdf'

const LeaveBalanceReportPdfModal = ({ open, onClose, ...pdfProps }) => (
  <DirectPdfPrint
    open={open}
    printKey={`${pdfProps.startDate}-${pdfProps.endDate}-${pdfProps.generatedAt}`}
    onClose={onClose}
    document={<LeaveBalanceReportPdf {...pdfProps} />}
  />
)

export default LeaveBalanceReportPdfModal
