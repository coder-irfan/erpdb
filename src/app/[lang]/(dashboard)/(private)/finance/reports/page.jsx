import { getServerSession } from 'next-auth'

import { authOptions } from '@/libs/auth'
import { getCompanySetupRecord } from '@/libs/companySetup'
import { serializeData } from '@/libs/serialize'
import { getDictionary } from '@/utils/getDictionary'
import { hasAnyPermission } from '@/utils/rbac'
import FinanceReportsView from '@/views/finance/reports/FinanceReportsView'

const FinanceReportsPage = async props => {
  const { lang } = await props.params

  const [dictionary, setup, session] = await Promise.all([
    getDictionary(lang),
    getCompanySetupRecord(),
    getServerSession(authOptions)
  ])

  return (
    <FinanceReportsView
      locale={lang}
      dictionary={dictionary.financeReports}
      setup={serializeData(setup)}
      generatedAt={new Date().toISOString()}
      canExportCsv={hasAnyPermission(session, ['finance_reports:export_csv'])}
      canExportPdf={hasAnyPermission(session, ['finance_reports:export_pdf'])}
      canPrint={hasAnyPermission(session, ['finance_reports:print'])}
    />
  )
}

export default FinanceReportsPage
