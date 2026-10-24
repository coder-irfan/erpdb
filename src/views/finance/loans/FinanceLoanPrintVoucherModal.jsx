'use client'

import Button from '@mui/material/Button'

import PdfPreviewModal from '@/components/pdf/PdfPreviewModal'
import PrintPreviewModal from '@/components/print/PrintPreviewModal'

import FinanceLoanPrint from './FinanceLoanPrint'
import { StaffLoanPdfDownloadLink, StaffLoanPdfPreview } from './StaffLoanPdf'

const FinanceLoanPrintVoucherModal = ({ open, loan, setup, locale, dictionary, onClose }) => {
  if (!loan) return null

  const borrower = loan.staff?.full_name || loan.entity_name || dictionary.common.notAvailable
  const isStaffLoan = loan.loan_type === 'STAFF'
  const fileName = `${loan.loan_number || 'staff-loan-voucher'}.pdf`.replace(/[<>:"/\\|?*]+/g, '-')

  if (isStaffLoan) {
    return (
      <PdfPreviewModal
        open={open}
        onClose={onClose}
        title={dictionary.print.staffTitle}
        icon='tabler-file-invoice'
        pageSize='A4'
        orientation='portrait'
        previewKey={loan.id}
        closeLabel={dictionary.actions.close}
        renderPreview={({ onLoad }) => (
          <StaffLoanPdfPreview loan={loan} setup={setup} locale={locale} dictionary={dictionary} onLoad={onLoad} />
        )}
        actions={
          <StaffLoanPdfDownloadLink loan={loan} setup={setup} locale={locale} dictionary={dictionary} fileName={fileName}>
            {({ loading }) => (
              <Button component='span' variant='contained' disabled={loading} startIcon={<i className='tabler-download' />}>
                {loading ? dictionary.actions.saving : dictionary.actions.printVoucher}
              </Button>
            )}
          </StaffLoanPdfDownloadLink>
        }
      />
    )
  }

  return (
    <PrintPreviewModal
      open={open}
      title={dictionary.actions.printVoucher}
      description={`${loan.loan_number} · ${borrower}`}
      printLabel={dictionary.actions.print}
      closeLabel={dictionary.actions.close}
      onClose={onClose}
    >
      <FinanceLoanPrint loan={loan} setup={setup} locale={locale} dictionary={dictionary} />
    </PrintPreviewModal>
  )
}

export default FinanceLoanPrintVoucherModal
