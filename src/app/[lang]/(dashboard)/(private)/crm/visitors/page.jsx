import { getServerSession } from 'next-auth'

import { authOptions } from '@/libs/auth'
import { getDictionary } from '@/utils/getDictionary'
import { hasAnyPermission } from '@/utils/rbac'
import CrmVisitorsView from '@/views/crm/visitors/CrmVisitorsView'

const CrmVisitorsPage = async props => {
  const { lang } = await props.params
  const [dictionary, session] = await Promise.all([getDictionary(lang), getServerSession(authOptions)])

  return (
    <CrmVisitorsView
      locale={lang}
      dictionary={dictionary.crmVisitors}
      canCreate={hasAnyPermission(session, ['crm_visitor:create'])}
      canUpdate={hasAnyPermission(session, ['crm_visitor:update'])}
      canCheckout={hasAnyPermission(session, ['crm_visitor:checkout'])}
      canConvert={hasAnyPermission(session, ['crm_visitor:convert'])}
      canDelete={hasAnyPermission(session, ['crm_visitor:delete'])}
    />
  )
}

export default CrmVisitorsPage
