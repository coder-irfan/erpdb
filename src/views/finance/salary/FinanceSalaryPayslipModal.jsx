'use client'

import Alert from '@mui/material/Alert'
import Button from '@mui/material/Button'

import PdfPreviewModal from '@/components/pdf/PdfPreviewModal'
import useFinanceSalaryDetail from '@/hooks/useFinanceSalaryDetail'

import { SalaryPayslipPdfDownloadLink, SalaryPayslipPdfPreview } from './SalaryPayslipPdf'

const FinanceSalaryPayslipModal = ({ open, salaryId, locale, dictionary, refreshKey, onClose }) => {
  const { data, loading, error } = useFinanceSalaryDetail({
    open,
    salaryId,
    locale,
    refreshKey,
    fallbackError: dictionary.messages.detailLoadFailed
  })

  const salary = data?.salary
  const company = data?.company

  const fileName = `${salary?.staff?.full_name || 'salary'}-${salary?.timesheet_month || 'payslip'}.pdf`.replace(
    /[<>:"/\\|?*]+/g,
    '-'
  )

  const isProvisional = !['FINALIZED', 'PAID'].includes(salary?.status)

  return (
    <PdfPreviewModal
      open={open}
      onClose={onClose}
      title={isProvisional ? dictionary.payslip.print.provisionalTitle : dictionary.payslip.print.title}
      icon='tabler-file-invoice'
      pageSize='A4'
      orientation='portrait'
      loading={loading}
      error={error ? <Alert severity='error'>{error}</Alert> : null}
      previewKey={`${salaryId || ''}-${refreshKey || 0}`}
      closeLabel={dictionary.actions.close}
      renderPreview={({ onLoad }) =>
        salary ? (
          <SalaryPayslipPdfPreview
            salary={salary}
            company={company}
            locale={locale}
            dictionary={dictionary}
            onLoad={onLoad}
          />
        ) : null
      }
      actions={
        salary ? (
          <SalaryPayslipPdfDownloadLink
            salary={salary}
            company={company}
            locale={locale}
            dictionary={dictionary}
            fileName={fileName}
          >
            {({ loading: preparing }) => (
              <Button
                component='span'
                variant='contained'
                disabled={preparing}
                startIcon={<i className='tabler-download' />}
              >
                {preparing
                  ? dictionary.payslip.print.preparingPdf || 'Preparing PDF…'
                  : isProvisional
                    ? dictionary.payslip.print.downloadPreview || dictionary.actions.preview
                    : dictionary.payslip.print.downloadPdf || dictionary.actions.print}
              </Button>
            )}
          </SalaryPayslipPdfDownloadLink>
        ) : null
      }
    />
  )
}

export default FinanceSalaryPayslipModal
