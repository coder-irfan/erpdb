'use client'

import DirectPdfPrint from '@/components/print/DirectPdfPrint'

import ClientReportPdf from './ClientReportPdf'

const ClientReportPrintModal = ({ open, loading, onClose, ...pdfProps }) => (
  <DirectPdfPrint
    open={open}
    printKey={`${pdfProps.fromDate || pdfProps.dateRange || 'report'}-${pdfProps.toDate || 'all'}`}
    onClose={onClose}
    document={!loading ? <ClientReportPdf {...pdfProps} /> : null}
  />
)

export default ClientReportPrintModal
