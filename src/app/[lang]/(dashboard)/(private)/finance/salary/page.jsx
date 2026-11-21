import { getServerSession } from 'next-auth'

import { getFinanceSalaryDictionary } from '@/data/dictionaries/financeSalary'
import { authOptions } from '@/libs/auth'
import { hasAnyPermission } from '@/utils/rbac'
import FinanceSalaryView from '@/views/finance/salary/FinanceSalaryView'

const SalaryPage = async props => {
  const { lang } = await props.params
  const session = await getServerSession(authOptions)

  return (
    <FinanceSalaryView
      locale={lang}
      dictionary={getFinanceSalaryDictionary(lang)}
      canForecast={hasAnyPermission(session, ['finance_salary:read'])}
      canGenerate={hasAnyPermission(session, ['finance_salary:generate'])}
      canUpdate={hasAnyPermission(session, ['finance_salary:update'])}
      canFinalize={hasAnyPermission(session, ['finance_salary:finalize'])}
      canPay={hasAnyPermission(session, ['finance_salary:pay'])}
      canReverse={hasAnyPermission(session, ['finance_salary:reverse'])}
      canDelete={hasAnyPermission(session, ['finance_salary:delete'])}
      canPrint={hasAnyPermission(session, ['finance_salary:print'])}
    />
  )
}

export default SalaryPage
