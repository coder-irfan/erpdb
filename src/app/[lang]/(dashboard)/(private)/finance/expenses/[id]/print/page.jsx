import { notFound } from 'next/navigation'

import Button from '@mui/material/Button'

import { getFinanceExpenseDetail } from '@/actions/financeExpense'
import { getCompanySetupRecord } from '@/libs/companySetup'
import { serializeData } from '@/libs/serialize'
import { getFinanceExpenseDictionary } from '@/data/dictionaries/financeExpense'
import { FinanceExpensePdfDownloadLink, FinanceExpensePdfPreview } from '@/views/finance/expense/FinanceExpensePdf'

const FinanceExpensePrintPage = async props => {
  const { id, lang } = await props.params

  const [result, setup] = await Promise.all([getFinanceExpenseDetail(id, { locale: lang }), getCompanySetupRecord()])

  if (!result.success) notFound()

  const dictionary = getFinanceExpenseDictionary(lang)
  const expense = serializeData(result.data)
  const pdfProps = { expense, setup: serializeData(setup), locale: lang, dictionary }
  const fileName = `${expense.voucher_number || `expense-voucher-${expense.id}`}.pdf`.replace(/[<>:"/\\|?*]+/g, '-')

  return (
    <div className='flex min-h-screen flex-col gap-4 bg-white p-4 sm:p-6'>
      <div className='flex justify-end'>
        <FinanceExpensePdfDownloadLink {...pdfProps} fileName={fileName}>
          <Button component='span' variant='contained' startIcon={<i className='tabler-download' />}>
            {dictionary.print.downloadPdf || dictionary.actions.download}
          </Button>
        </FinanceExpensePdfDownloadLink>
      </div>
      <div className='min-h-0 flex-1 overflow-hidden rounded border border-[#D8DEE9] bg-white'>
        <FinanceExpensePdfPreview
          {...pdfProps}
          viewerStyle={{ height: 'calc(100vh - 104px)', backgroundColor: '#FFFFFF' }}
        />
      </div>
    </div>
  )
}

export default FinanceExpensePrintPage
