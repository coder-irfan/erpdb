'use client'

import DirectPdfPrint from '@/components/print/DirectPdfPrint'

import InventoryReportPdf from './InventoryReportPdf'

const InventoryReportPdfModal = ({ open, onClose, ...pdfProps }) => (
  <DirectPdfPrint
    open={open}
    printKey={`${pdfProps.startDate}-${pdfProps.endDate}-${pdfProps.generatedAt}`}
    onClose={onClose}
    document={<InventoryReportPdf {...pdfProps} />}
  />
)

export default InventoryReportPdfModal
