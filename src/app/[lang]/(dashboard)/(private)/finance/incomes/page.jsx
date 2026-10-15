import { getServerSession } from 'next-auth'

import { getFinanceIncomeDictionary } from '@/data/dictionaries/financeIncome'
import { authOptions } from '@/libs/auth'
import { getCompanySetupRecord } from '@/libs/companySetup'
import { serializeData } from '@/libs/serialize'
import { hasAnyPermission } from '@/utils/rbac'
import FinanceIncomeView from '@/views/finance/income/FinanceIncomeView'

const IncomesPage = async props => {
  const { lang } = await props.params
  const [session, setup] = await Promise.all([getServerSession(authOptions), getCompanySetupRecord()])

  return (
    <FinanceIncomeView
      locale={lang}
      dictionary={getFinanceIncomeDictionary(lang)}
      canCreate={hasAnyPermission(session, ['finance_income:create'])}
      canUpdate={hasAnyPermission(session, ['finance_income:update'])}
      canMarkPaid={hasAnyPermission(session, ['finance_income:mark_paid'])}
      canReverse={hasAnyPermission(session, ['finance_income:reverse'])}
      canDelete={hasAnyPermission(session, ['finance_income:delete'])}
      canPrint={hasAnyPermission(session, ['finance_income:print'])}
      setup={serializeData(setup)}
    />
  )
}

export default IncomesPage
