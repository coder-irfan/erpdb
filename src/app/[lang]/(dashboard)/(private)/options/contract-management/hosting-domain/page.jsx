import { getServerSession } from 'next-auth'

import { getOptionsListPaginated } from '@/actions/options'
import { authOptions } from '@/libs/auth'
import { getDictionary } from '@/utils/getDictionary'
import { hasAnyPermission } from '@/utils/rbac'
import SingleCategoryOptionsView from '@/views/options/shared/SingleCategoryOptionsView'

const HostingDomainOptionsPage = async props => {
  const { lang } = await props.params

  const [dictionary, session, plansResult, tldsResult] = await Promise.all([
    getDictionary(lang),
    getServerSession(authOptions),
    getOptionsListPaginated({ category: 'HOSTING_PLAN', page: 1, limit: 200, locale: lang }),
    getOptionsListPaginated({ category: 'DOMAIN_TLD', page: 1, limit: 200, locale: lang })
  ])

  const canManage = hasAnyPermission(session, ['options_hosting_domain:manage'])
  const labels = dictionary.hostingDomainOptions

  return (
    <div className='flex flex-col gap-6'>
      {[
        ['HOSTING_PLAN', plansResult, labels.hostingPlans, 'tabler-server'],
        ['DOMAIN_TLD', tldsResult, labels.domainTlds, 'tabler-world-www']
      ].map(([category, result, section, icon]) => (
        <section key={category} className='flex flex-col gap-3'>
          <div>
            <h2 className='text-lg font-semibold'>{section.sectionTitle}</h2>
            <p className='text-sm text-textSecondary'>{section.description}</p>
          </div>
          <SingleCategoryOptionsView
            category={category}
            initialOptions={result.success ? result.data.options : []}
            canWrite={canManage}
            canDelete={canManage}
            locale={lang}
            dictionary={section}
            managementDictionary={dictionary.optionsManagement}
            icon={icon}
          />
        </section>
      ))}
    </div>
  )
}

export default HostingDomainOptionsPage
