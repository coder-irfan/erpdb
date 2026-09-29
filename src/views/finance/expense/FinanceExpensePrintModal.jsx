'use client'

import Button from '@mui/material/Button'

import PdfPreviewModal from '@/components/pdf/PdfPreviewModal'

import { FinanceExpensePdfDownloadLink, FinanceExpensePdfPreview } from './FinanceExpensePdf'

const FinanceExpensePrintModal = ({ open, expense, setup, locale, dictionary, onClose }) => {
  if (!expense) return null

  const voucherNumber = expense.voucher_number || `expense-voucher-${expense.id}`
  const fileName = `${voucherNumber}.pdf`.replace(/[<>:"/\\|?*]+/g, '-')

  return (
    <PdfPreviewModal
      open={open}
      onClose={onClose}
      title={dictionary.print.title}
      icon='tabler-receipt-refund'
      pageSize='A4'
      orientation='portrait'
      previewKey={expense.id}
      closeLabel={dictionary.actions.close}
      renderPreview={({ onLoad }) => (
        <FinanceExpensePdfPreview
          expense={expense}
          setup={setup}
          locale={locale}
          dictionary={dictionary}
          onLoad={onLoad}
        />
      )}
      actions={
        <FinanceExpensePdfDownloadLink
          expense={expense}
          setup={setup}
          locale={locale}
          dictionary={dictionary}
          fileName={fileName}
        >
          {({ loading }) => (
            <Button
              component='span'
              variant='contained'
              disabled={loading}
              startIcon={<i className='tabler-download' />}
            >
              {loading
                ? dictionary.print.preparingPdf || 'Preparing PDF…'
                : dictionary.print.downloadPdf || dictionary.actions.download}
            </Button>
          )}
        </FinanceExpensePdfDownloadLink>
      }
    />
  )
}

export default FinanceExpensePrintModal
