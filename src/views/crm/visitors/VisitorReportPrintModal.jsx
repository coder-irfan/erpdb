'use client'

import DirectPdfPrint from '@/components/print/DirectPdfPrint'

import VisitorReportPdf from './VisitorReportPdf'

const VisitorReportPrintModal = ({ open, loading, onClose, ...pdfProps }) => (
  <DirectPdfPrint
    open={open}
    printKey={`${pdfProps.fromDate || pdfProps.dateRange || 'report'}-${pdfProps.toDate || 'all'}`}
    onClose={onClose}
    document={!loading ? <VisitorReportPdf {...pdfProps} /> : null}
  />
)

export default VisitorReportPrintModal
