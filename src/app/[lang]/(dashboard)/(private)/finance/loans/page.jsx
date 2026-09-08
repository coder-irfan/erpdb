import { getServerSession } from 'next-auth'

import { getFinanceLoanDictionary } from '@/data/dictionaries/financeLoan'
import { authOptions } from '@/libs/auth'
import { getCompanySetupRecord } from '@/libs/companySetup'
import { serializeData } from '@/libs/serialize'
import { hasAnyPermission } from '@/utils/rbac'
import FinanceLoansView from '@/views/finance/loans/FinanceLoansView'

const LoansPage = async props => {
  const { lang } = await props.params
  const [session, setup] = await Promise.all([getServerSession(authOptions), getCompanySetupRecord()])

  return (
    <FinanceLoansView
      locale={lang}
      dictionary={getFinanceLoanDictionary(lang)}
      canCreate={hasAnyPermission(session, ['finance_loan:create'])}
      canChangeStatus={hasAnyPermission(session, ['finance_loan:change_status'])}
      canApproveAndDisburse={hasAnyPermission(session, ['finance_loan:approve_disburse'])}
      canRepay={hasAnyPermission(session, ['finance_loan:repay'])}
      canPrint={hasAnyPermission(session, ['finance_loan:print'])}
      setup={serializeData(setup)}
    />
  )
}

export default LoansPage
