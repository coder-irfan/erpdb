'use client'

import Button from '@mui/material/Button'

import PdfPreviewModal from '@/components/pdf/PdfPreviewModal'

import { FinanceIncomePdfDownloadLink, FinanceIncomePdfPreview } from './FinanceIncomePdf'

const FinanceIncomePrintModal = ({ open, income, setup, locale, dictionary, onClose }) => {
  if (!income) return null

  const voucherNumber = income.receipt_voucher_number || `payment-receipt-${income.id}`
  const fileName = `${voucherNumber}.pdf`.replace(/[<>:"/\\|?*]+/g, '-')

  return (
    <PdfPreviewModal
      open={open}
      onClose={onClose}
      title={dictionary.print.title}
      icon='tabler-receipt'
      pageSize='A4'
      orientation='portrait'
      previewKey={income.id}
      closeLabel={dictionary.actions.close}
      renderPreview={({ onLoad }) => (
        <FinanceIncomePdfPreview
          income={income}
          setup={setup}
          locale={locale}
          dictionary={dictionary}
          onLoad={onLoad}
        />
      )}
      actions={
        <FinanceIncomePdfDownloadLink
          income={income}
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
                : dictionary.print.downloadPdf || dictionary.actions.printReceipt}
            </Button>
          )}
        </FinanceIncomePdfDownloadLink>
      }
    />
  )
}

export default FinanceIncomePrintModal
