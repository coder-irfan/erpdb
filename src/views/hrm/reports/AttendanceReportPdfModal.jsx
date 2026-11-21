'use client'

import DirectPdfPrint from '@/components/print/DirectPdfPrint'

import AttendanceReportPdf from './AttendanceReportPdf'

const AttendanceReportPdfModal = ({ open, onClose, ...pdfProps }) => (
  <DirectPdfPrint
    open={open}
    printKey={`${pdfProps.startDate}-${pdfProps.endDate}-${pdfProps.generatedAt}`}
    onClose={onClose}
    document={<AttendanceReportPdf {...pdfProps} />}
  />
)

export default AttendanceReportPdfModal
