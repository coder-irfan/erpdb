'use client'

import DirectPdfPrint from '@/components/print/DirectPdfPrint'

import LeadReportPdf from './LeadReportPdf'

const LeadReportPrintModal = ({ open, loading, onClose, ...pdfProps }) => (
  <DirectPdfPrint
    open={open}
    printKey={`${pdfProps.fromDate || pdfProps.dateRange || 'report'}-${pdfProps.toDate || 'all'}`}
    onClose={onClose}
    document={!loading ? <LeadReportPdf {...pdfProps} /> : null}
  />
)

export default LeadReportPrintModal
