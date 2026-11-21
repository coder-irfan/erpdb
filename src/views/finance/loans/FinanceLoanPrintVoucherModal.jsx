'use client'

import DirectHtmlPrint from '@/components/print/DirectHtmlPrint'
import DirectPdfPrint from '@/components/print/DirectPdfPrint'

import FinanceLoanPrint from './FinanceLoanPrint'
import StaffLoanPdf from './StaffLoanPdf'

const FinanceLoanPrintVoucherModal = ({ open, loan, setup, locale, dictionary, onClose }) => {
  if (!loan) return null

  if (loan.loan_type !== 'STAFF') {
    return (
      <DirectHtmlPrint open={open} printKey={loan.id} onClose={onClose}>
        <FinanceLoanPrint loan={loan} setup={setup} locale={locale} dictionary={dictionary} />
      </DirectHtmlPrint>
    )
  }

  return (
    <DirectPdfPrint
      open={open}
      printKey={loan.id}
      onClose={onClose}
      document={<StaffLoanPdf loan={loan} setup={setup} locale={locale} dictionary={dictionary} />}
    />
  )
}

export default FinanceLoanPrintVoucherModal
