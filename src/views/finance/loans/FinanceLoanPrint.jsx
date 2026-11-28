'use client'

import { CorporateLoanPdfPreview } from './CorporateLoanPdf'
import { StaffLoanPdfPreview } from './StaffLoanPdf'

const FinanceLoanPrint = ({ loan, setup, locale, dictionary }) => {
  if (loan.loan_type === 'STAFF') {
    return (
      <StaffLoanPdfPreview
        loan={loan}
        setup={setup}
        locale={locale}
        dictionary={dictionary}
        viewerStyle={{ minHeight: '100vh' }}
      />
    )
  }

  return (
    <CorporateLoanPdfPreview
      loan={loan}
      setup={setup}
      locale={locale}
      dictionary={dictionary}
      viewerStyle={{ minHeight: '100vh' }}
    />
  )
}

export default FinanceLoanPrint
