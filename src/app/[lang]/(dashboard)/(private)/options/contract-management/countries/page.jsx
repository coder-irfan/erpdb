import { getServerSession } from 'next-auth'

import { getOptionsListPaginated } from '@/actions/options'
import { authOptions } from '@/libs/auth'
import { getDictionary } from '@/utils/getDictionary'
import { hasAnyPermission } from '@/utils/rbac'
import SingleCategoryOptionsView from '@/views/options/shared/SingleCategoryOptionsView'

const ContractCountriesOptionsPage = async props => {
  const { lang } = await props.params

  const [dictionary, session, countriesResult, languagesResult] = await Promise.all([
    getDictionary(lang),
    getServerSession(authOptions),
    getOptionsListPaginated({ category: 'COUNTRY', page: 1, limit: 200, locale: lang }),
    getOptionsListPaginated({ category: 'CONTRACT_LANGUAGE', page: 1, limit: 200, locale: lang })
  ])

  const canManage = hasAnyPermission(session, ['options_contract_countries:manage'])

  return (
    <div className='flex flex-col gap-6'>
      <section className='flex flex-col gap-3'>
        <div>
          <h2 className='text-lg font-semibold'>{dictionary.optionsManagement.contractCountries.sectionTitle}</h2>
          <p className='text-sm text-textSecondary'>{dictionary.optionsManagement.contractCountries.description}</p>
        </div>
        <SingleCategoryOptionsView
          category='COUNTRY'
          initialOptions={countriesResult.success ? countriesResult.data.options : []}
          canWrite={canManage}
          canDelete={canManage}
          locale={lang}
          dictionary={dictionary.optionsManagement.contractCountries}
          managementDictionary={dictionary.optionsManagement}
          icon='tabler-world'
        />
      </section>
      <section className='flex flex-col gap-3'>
        <div>
          <h2 className='text-lg font-semibold'>{dictionary.optionsManagement.contractLanguages.sectionTitle}</h2>
          <p className='text-sm text-textSecondary'>{dictionary.optionsManagement.contractLanguages.description}</p>
        </div>
        <SingleCategoryOptionsView
          category='CONTRACT_LANGUAGE'
          initialOptions={languagesResult.success ? languagesResult.data.options : []}
          canWrite={canManage}
          canDelete={canManage}
          locale={lang}
          dictionary={dictionary.optionsManagement.contractLanguages}
          managementDictionary={dictionary.optionsManagement}
          icon='tabler-language'
        />
      </section>
    </div>
  )
}

export default ContractCountriesOptionsPage
