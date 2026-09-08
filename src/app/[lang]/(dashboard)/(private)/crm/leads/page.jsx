import { getServerSession } from 'next-auth'

import { authOptions } from '@/libs/auth'
import { getCompanySetupRecord } from '@/libs/companySetup'
import { getDictionary } from '@/utils/getDictionary'
import { hasAnyPermission } from '@/utils/rbac'
import CrmLeadsView from '@/views/crm/leads/CrmLeadsView'

const CrmLeadsPage = async props => {
  const { lang } = await props.params

  const [dictionary, setup, session] = await Promise.all([
    getDictionary(lang),
    getCompanySetupRecord(),
    getServerSession(authOptions)
  ])

  return (
    <CrmLeadsView
      locale={lang}
      dictionary={dictionary.crmLeads}
      currencyCode={setup.currency_code || 'AFN'}
      canCreate={hasAnyPermission(session, ['crm_lead:create'])}
      canUpdate={hasAnyPermission(session, ['crm_lead:update'])}
      canChangeStatus={hasAnyPermission(session, ['crm_lead:change_status'])}
      canConvert={hasAnyPermission(session, ['crm_lead:convert'])}
      canReadActivities={hasAnyPermission(session, ['crm_lead_activities:read'])}
      canLogActivity={hasAnyPermission(session, ['crm_lead_activities:create'])}
      canDelete={hasAnyPermission(session, ['crm_lead:delete'])}
    />
  )
}

export default CrmLeadsPage
