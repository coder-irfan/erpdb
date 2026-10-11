import Link from 'next/link'
import { notFound } from 'next/navigation'

import Alert from '@mui/material/Alert'
import Button from '@mui/material/Button'

import { getStaffContractById } from '@/actions/hrm/contracts'
import { MasterContractPdfDownloadLink, MasterContractPdfPreview } from '@/components/pdf/MasterContractPdf'
import { getDictionary } from '@/utils/getDictionary'
import { buildStaffContractPdfProps } from '@/views/hrm/contracts/staffContractPdfProps'

const StaffContractPrintPage = async props => {
  const { id, lang } = await props.params

  const [dictionary, result] = await Promise.all([
    getDictionary(lang),
    getStaffContractById(id, { locale: lang, intent: 'print' })
  ])

  if (result.code === 'CONTRACT_NOT_FOUND') notFound()

  if (!result.success) {
    return <Alert severity='error'>{result.error}</Alert>
  }

  const pdfProps = buildStaffContractPdfProps({
    contract: result.data.contract,
    setup: result.data.setup,
    locale: lang,
    dictionary: dictionary.hrmContracts
  })

  const fileName = `${result.data.contract.contract_number || 'staff-contract'}.pdf`

  return (
    <div className='flex min-h-screen flex-col gap-4 bg-white p-4 sm:p-6'>
      <div className='flex flex-wrap items-center justify-between gap-3'>
        <Link href={`/${lang}/hrm/contracts`}>
          <Button component='span' variant='tonal' color='secondary' startIcon={<i className='tabler-arrow-left' />}>
            {dictionary.hrmContracts.actions.back}
          </Button>
        </Link>
        <MasterContractPdfDownloadLink {...pdfProps} fileName={fileName}>
          <span className='inline-flex items-center gap-2 rounded bg-primary px-4 py-2 text-sm font-medium text-white'>
            <i className='tabler-download' />
            {dictionary.hrmContracts.actions.printSavePdf || 'Download PDF'}
          </span>
        </MasterContractPdfDownloadLink>
      </div>
      <div className='min-h-0 flex-1 overflow-hidden rounded border border-[#D8DEE9] bg-white'>
        <MasterContractPdfPreview {...pdfProps} viewerStyle={{ height: 'calc(100vh - 132px)', backgroundColor: '#FFFFFF' }} />
      </div>
    </div>
  )
}

export default StaffContractPrintPage
