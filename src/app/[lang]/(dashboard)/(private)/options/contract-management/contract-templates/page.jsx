import { getServerSession } from 'next-auth'

import { getOptionsListPaginated } from '@/actions/options'
import { authOptions } from '@/libs/auth'
import { getDictionary } from '@/utils/getDictionary'
import { hasAnyPermission } from '@/utils/rbac'
import ContractPolicyTable from '@/views/options/contracts/ContractPolicyTable'

const EMPTY_RESULT = { options: [], totalCount: 0, page: 1, totalPages: 1 }

const ContractTemplatesPage = async props => {
  const { lang } = await props.params

  const [dictionary, session, result] = await Promise.all([
    getDictionary(lang),
    getServerSession(authOptions),
    getOptionsListPaginated({ category: 'CONTRACT_POLICY', locale: lang })
  ])

  return (
    <ContractPolicyTable
      initialResult={result.success ? result.data : EMPTY_RESULT}
      initialError={result.success ? null : result.error}
      canCreate={hasAnyPermission(session, ['options_contract_templates:manage'])}
      canUpdate={hasAnyPermission(session, ['options_contract_templates:manage'])}
      canDelete={hasAnyPermission(session, ['options_contract_templates:manage'])}
      locale={lang}
      dictionary={dictionary.optionsManagement}
    />
  )
}

export default ContractTemplatesPage
