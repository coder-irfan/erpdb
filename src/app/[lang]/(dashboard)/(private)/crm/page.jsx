import { getServerSession } from 'next-auth'

import CrmWorkspace from '@/views/crm/CrmWorkspace'
import { authOptions } from '@/libs/auth'
import { getCompanySetupRecord } from '@/libs/companySetup'
import { getBrandingSettings } from '@/libs/systemSettings'
import { getDictionary } from '@/utils/getDictionary'
import { hasAnyPermission } from '@/utils/rbac'

const CrmPage = async props => {
  const { lang } = await props.params

  const [dictionary, setup, branding, session] = await Promise.all([
    getDictionary(lang),
    getCompanySetupRecord(),
    getBrandingSettings(),
    getServerSession(authOptions)
  ])

  const permissions = {
    visitors: {
      read: hasAnyPermission(session, ['crm_visitor:read']),
      canCreate: hasAnyPermission(session, ['crm_visitor:create']),
      canUpdate: hasAnyPermission(session, ['crm_visitor:update']),
      canCheckout: hasAnyPermission(session, ['crm_visitor:checkout']),
      canConvert: hasAnyPermission(session, ['crm_visitor:convert']),
      canDelete: hasAnyPermission(session, ['crm_visitor:delete'])
    },
    leads: {
      read: hasAnyPermission(session, ['crm_lead:read']),
      canCreate: hasAnyPermission(session, ['crm_lead:create']),
      canUpdate: hasAnyPermission(session, ['crm_lead:update']),
      canChangeStatus: hasAnyPermission(session, ['crm_lead:change_status']),
      canConvert: hasAnyPermission(session, ['crm_lead:convert']),
      canReadActivities: hasAnyPermission(session, ['crm_lead_activities:read']),
      canLogActivity: hasAnyPermission(session, ['crm_lead_activities:create']),
      canDelete: hasAnyPermission(session, ['crm_lead:delete'])
    },
    clients: {
      read: hasAnyPermission(session, ['crm_client:read']),
      canCreate: hasAnyPermission(session, ['crm_client:create']),
      canUpdate: hasAnyPermission(session, ['crm_client:update']),
      canLogActivity: hasAnyPermission(session, ['crm_client_activities:create']),
      canDelete: hasAnyPermission(session, ['crm_client:delete']),
      detailPermissions: {
        projects: hasAnyPermission(session, ['crm_client_projects:read']),
        contracts: hasAnyPermission(session, ['crm_client_contracts:read']),
        invoices: hasAnyPermission(session, ['crm_client_invoices:read']),
        activities: hasAnyPermission(session, ['crm_client_activities:read'])
      }
    }
  }

  return (
    <CrmWorkspace
      locale={lang}
      currencyCode={setup.currency_code || 'AFN'}
      setup={{ ...setup, company_logo: setup.company_logo || branding.lightLogoUrl || null, ...branding }}
      dictionary={dictionary.crmHub}
      moduleDictionaries={{
        visitors: dictionary.crmVisitors,
        leads: dictionary.crmLeads,
        clients: dictionary.crmClients
      }}
      permissions={permissions}
    />
  )
}

export default CrmPage
