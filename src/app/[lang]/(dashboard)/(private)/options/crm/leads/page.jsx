import { getServerSession } from 'next-auth'

import { getOptionsListPaginated } from '@/actions/options'
import { authOptions } from '@/libs/auth'
import { getDictionary } from '@/utils/getDictionary'
import { hasAnyPermission } from '@/utils/rbac'
import CrmLeadOptionsView from '@/views/options/crm/CrmLeadOptionsView'

const CrmLeadOptionsPage = async props => {
  const { lang } = await props.params

  const [dictionary, session, sources] = await Promise.all([
    getDictionary(lang),
    getServerSession(authOptions),
    getOptionsListPaginated({ category: 'LEAD_SOURCE', page: 1, limit: 100, locale: lang })
  ])

  return (
    <CrmLeadOptionsView
      initialData={{
        LEAD_SOURCE: sources.success ? sources.data.options : []
      }}
      canWrite={hasAnyPermission(session, ['options_crm_leads:manage'])}
      canDelete={hasAnyPermission(session, ['options_crm_leads:manage'])}
      locale={lang}
      dictionary={dictionary.crmLeadOptions}
      managementDictionary={dictionary.optionsManagement}
    />
  )
}

export default CrmLeadOptionsPage
