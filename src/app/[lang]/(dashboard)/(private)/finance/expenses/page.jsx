import { getServerSession } from 'next-auth'

import { getFinanceExpenseDictionary } from '@/data/dictionaries/financeExpense'
import { authOptions } from '@/libs/auth'
import { getCompanySetupRecord } from '@/libs/companySetup'
import { serializeData } from '@/libs/serialize'
import { hasAnyPermission } from '@/utils/rbac'
import FinanceExpenseView from '@/views/finance/expense/FinanceExpenseView'

const ExpensesPage = async props => {
  const { lang } = await props.params
  const [session, setup] = await Promise.all([getServerSession(authOptions), getCompanySetupRecord()])

  return (
    <FinanceExpenseView
      locale={lang}
      dictionary={getFinanceExpenseDictionary(lang)}
      canCreate={hasAnyPermission(session, ['finance_expense:create'])}
      canUpdate={hasAnyPermission(session, ['finance_expense:update'])}
      canDelete={hasAnyPermission(session, ['finance_expense:delete'])}
      canApprove={hasAnyPermission(session, ['finance_expense:approve'])}
      canReject={hasAnyPermission(session, ['finance_expense:reject'])}
      canPay={hasAnyPermission(session, ['finance_expense:pay'])}
      canReverse={hasAnyPermission(session, ['finance_expense:reverse'])}
      canPrint={hasAnyPermission(session, ['finance_expense:print'])}
      canDownloadAttachment={hasAnyPermission(session, ['finance_expense:download_attachment'])}
      setup={serializeData(setup)}
    />
  )
}

export default ExpensesPage
