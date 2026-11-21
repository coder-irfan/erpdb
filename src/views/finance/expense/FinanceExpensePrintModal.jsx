'use client'

import DirectPdfPrint from '@/components/print/DirectPdfPrint'

import FinanceExpensePdf from './FinanceExpensePdf'

const FinanceExpensePrintModal = ({ open, expense, setup, locale, dictionary, onClose }) => {
  if (!expense) return null

  return (
    <DirectPdfPrint
      open={open}
      printKey={expense.id}
      onClose={onClose}
      document={<FinanceExpensePdf expense={expense} setup={setup} locale={locale} dictionary={dictionary} />}
    />
  )
}

export default FinanceExpensePrintModal
