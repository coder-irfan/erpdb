import { getServerSession } from 'next-auth'

import { authOptions } from '@/libs/auth'
import { getCompanySetupRecord } from '@/libs/companySetup'
import { getBrandingSettings } from '@/libs/systemSettings'
import { getDictionary } from '@/utils/getDictionary'
import { hasAnyPermission } from '@/utils/rbac'
import ContractsView from '@/views/contracts/ContractsView'

const OtherContractsPage = async props => {
  const { lang } = await props.params
  const [dictionary, session, setup, branding] = await Promise.all([getDictionary(lang), getServerSession(authOptions), getCompanySetupRecord(), getBrandingSettings()])

  return (
    <ContractsView
      locale={lang}
      dictionary={dictionary.contractsMain}
      setup={{ ...setup, company_logo: setup.company_logo || branding.lightLogoUrl || null }}
      canCreate={hasAnyPermission(session, ['contracts_other:create'])}
      canUpdate={hasAnyPermission(session, ['contracts_other:update'])}
      canChangeStatus={hasAnyPermission(session, ['contracts_other:change_status'])}
      canDelete={hasAnyPermission(session, ['contracts_other:delete'])}
      canPrint={hasAnyPermission(session, ['contracts_other:print'])}
      canRunAudit={false}
      scope='OTHERS'
      contractContext='OTHERS'
    />
  )
}

export default OtherContractsPage
