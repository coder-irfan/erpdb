import { getServerSession } from 'next-auth'

import { getOptionsListPaginated } from '@/actions/options'
import { authOptions } from '@/libs/auth'
import { getDictionary } from '@/utils/getDictionary'
import { hasAnyPermission } from '@/utils/rbac'
import PayrollOptionsView from '@/views/options/hrm/PayrollOptionsView'

const PayrollOptionsPage = async props => {
  const { lang } = await props.params

  const [dictionary, session, paymentMethods] = await Promise.all([
    getDictionary(lang),
    getServerSession(authOptions),
    getOptionsListPaginated({ category: 'PAYROLL_PAYMENT_METHOD', page: 1, limit: 100, locale: lang })
  ])

  return (
    <PayrollOptionsView
      initialData={{
        PAYROLL_PAYMENT_METHOD: paymentMethods.success ? paymentMethods.data.options : []
      }}
      canWrite={hasAnyPermission(session, ['options_hrm_payroll:manage'])}
      canDelete={hasAnyPermission(session, ['options_hrm_payroll:manage'])}
      locale={lang}
      dictionary={dictionary.payrollOptions}
      managementDictionary={dictionary.optionsManagement}
    />
  )
}

export default PayrollOptionsPage
