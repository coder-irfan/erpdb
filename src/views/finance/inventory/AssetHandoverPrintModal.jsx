'use client'

import DirectPdfPrint from '@/components/print/DirectPdfPrint'

import AssetHandoverPdf from './AssetHandoverPdf'

const AssetHandoverPrintModal = ({ open, handover, setup, locale, dictionary, onClose }) => {
  if (!handover) return null

  return (
    <DirectPdfPrint
      open={open}
      printKey={handover.id}
      onClose={onClose}
      document={<AssetHandoverPdf handover={handover} setup={setup} locale={locale} dictionary={dictionary} />}
    />
  )
}

export default AssetHandoverPrintModal
