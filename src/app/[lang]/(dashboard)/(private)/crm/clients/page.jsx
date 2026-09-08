import { getServerSession } from 'next-auth'

import { authOptions } from '@/libs/auth'
import { getCompanySetupRecord } from '@/libs/companySetup'
import { getDictionary } from '@/utils/getDictionary'
import { hasAnyPermission } from '@/utils/rbac'
import CrmClientsView from '@/views/crm/clients/CrmClientsView'

const CrmClientsPage = async props => {
  const { lang } = await props.params

  const [dictionary, setup, session] = await Promise.all([
    getDictionary(lang),
    getCompanySetupRecord(),
    getServerSession(authOptions)
  ])

  return (
    <CrmClientsView
      locale={lang}
      dictionary={dictionary.crmClients}
      currencyCode={setup.currency_code || 'AFN'}
      canCreate={hasAnyPermission(session, ['crm_client:create'])}
      canUpdate={hasAnyPermission(session, ['crm_client:update'])}
      canLogActivity={hasAnyPermission(session, ['crm_client_activities:create'])}
      canDelete={hasAnyPermission(session, ['crm_client:delete'])}
      detailPermissions={{
        projects: hasAnyPermission(session, ['crm_client_projects:read']),
        contracts: hasAnyPermission(session, ['crm_client_contracts:read']),
        invoices: hasAnyPermission(session, ['crm_client_invoices:read']),
        activities: hasAnyPermission(session, ['crm_client_activities:read'])
      }}
    />
  )
}

export default CrmClientsPage
