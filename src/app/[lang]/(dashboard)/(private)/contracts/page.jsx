import { getServerSession } from 'next-auth'

import { authOptions } from '@/libs/auth'
import { getCompanySetupRecord } from '@/libs/companySetup'
import { getBrandingSettings } from '@/libs/systemSettings'
import { getAppMode } from '@/libs/appMode'
import { getDictionary } from '@/utils/getDictionary'
import { hasAnyPermission } from '@/utils/rbac'
import ContractsWorkspace from '@/views/contracts/ContractsWorkspace'

const ContractsPage = async props => {
  const { lang } = await props.params

  const [dictionary, session, setup, branding] = await Promise.all([
    getDictionary(lang),
    getServerSession(authOptions),
    getCompanySetupRecord(),
    getBrandingSettings()
  ])

  const customerPermissions = {
    read: hasAnyPermission(session, ['contracts:read']),
    canCreate: hasAnyPermission(session, ['contracts:create']),
    canUpdate: hasAnyPermission(session, ['contracts:update']),
    canChangeStatus: hasAnyPermission(session, ['contracts:change_status']),
    canDelete: hasAnyPermission(session, ['contracts:delete']),
    canPrint: hasAnyPermission(session, ['contracts:print']),
    canRunAudit: process.env.NODE_ENV !== 'production' && hasAnyPermission(session, ['contracts:audit'])
  }

  return (
    <ContractsWorkspace
      locale={lang}
      mode={getAppMode()}
      dictionaries={{
        contracts: dictionary.contractsMain,
        invoices: dictionary.contractInvoices,
        website: dictionary.websiteContracts,
        hosting: dictionary.hostingContracts,
        database: dictionary.databaseContracts,
        graphic: dictionary.graphicDesignContracts,
        expiring: dictionary.expiringContracts,
        workspace: dictionary.contractWorkspace
      }}
      setup={{ ...setup, company_logo: setup.company_logo || branding.lightLogoUrl || null }}
      permissions={{
        customer: customerPermissions,
        others: {
          read: hasAnyPermission(session, ['contracts_other:read']),
          canCreate: hasAnyPermission(session, ['contracts_other:create']),
          canUpdate: hasAnyPermission(session, ['contracts_other:update']),
          canChangeStatus: hasAnyPermission(session, ['contracts_other:change_status']),
          canDelete: hasAnyPermission(session, ['contracts_other:delete']),
          canPrint: hasAnyPermission(session, ['contracts_other:print']),
          canRunAudit: false
        },
        invoices: {
          read: hasAnyPermission(session, ['contracts_invoice:read']),
          canCreate: hasAnyPermission(session, ['contracts_invoice:create']),
          canUpdate: hasAnyPermission(session, ['contracts_invoice:update']),
          canChangeStatus: hasAnyPermission(session, ['contracts_invoice:change_status']),
          canRecordPayment: hasAnyPermission(session, ['contracts_invoice:record_payment']),
          canDelete: hasAnyPermission(session, ['contracts_invoice:delete']),
          canPrint: hasAnyPermission(session, ['contracts_invoice:print']),
          canQuickAddClient: hasAnyPermission(session, ['crm_client:create'])
        }
      }}
    />
  )
}

export default ContractsPage
