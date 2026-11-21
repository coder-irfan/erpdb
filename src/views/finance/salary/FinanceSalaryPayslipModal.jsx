'use client'

import DirectPdfPrint from '@/components/print/DirectPdfPrint'
import useFinanceSalaryDetail from '@/hooks/useFinanceSalaryDetail'

import SalaryPayslipPdf from './SalaryPayslipPdf'

const FinanceSalaryPayslipModal = ({ open, salaryId, locale, dictionary, refreshKey, onClose }) => {
  const { data } = useFinanceSalaryDetail({
    open,
    salaryId,
    locale,
    refreshKey,
    fallbackError: dictionary.messages.detailLoadFailed
  })

  const salary = data?.salary
  const company = data?.company

  return (
    <DirectPdfPrint
      open={open}
      printKey={`${salary?.id || salaryId || ''}-${refreshKey || 0}`}
      onClose={onClose}
      document={
        salary ? <SalaryPayslipPdf salary={salary} company={company} locale={locale} dictionary={dictionary} /> : null
      }
    />
  )
}

export default FinanceSalaryPayslipModal
