'use client'

import DirectPdfPrint from '@/components/print/DirectPdfPrint'

import FinanceIncomePdf from './FinanceIncomePdf'

const FinanceIncomePrintModal = ({ open, income, setup, locale, dictionary, onClose }) => {
  if (!income) return null

  return (
    <DirectPdfPrint
      open={open}
      printKey={income.id}
      onClose={onClose}
      document={<FinanceIncomePdf income={income} setup={setup} locale={locale} dictionary={dictionary} />}
    />
  )
}

export default FinanceIncomePrintModal
