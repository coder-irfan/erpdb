'use client'

import DirectPdfPrint from '@/components/print/DirectPdfPrint'

import CorporateLoanPdf from './CorporateLoanPdf'
import StaffLoanPdf from './StaffLoanPdf'

const FinanceLoanPrintVoucherModal = ({ open, loan, setup, locale, dictionary, onClose }) => {
  if (!loan) return null

  return (
    <DirectPdfPrint
      open={open}
      printKey={loan.id}
      onClose={onClose}
      document={
        loan.loan_type === 'STAFF' ? (
          <StaffLoanPdf loan={loan} setup={setup} locale={locale} dictionary={dictionary} />
        ) : (
          <CorporateLoanPdf loan={loan} setup={setup} locale={locale} dictionary={dictionary} />
        )
      }
    />
  )
}

export default FinanceLoanPrintVoucherModal
