import { getServerSession } from 'next-auth'

import { getOptionsListPaginated } from '@/actions/options'
import { authOptions } from '@/libs/auth'
import { getDictionary } from '@/utils/getDictionary'
import { hasAnyPermission } from '@/utils/rbac'
import SingleCategoryOptionsView from '@/views/options/shared/SingleCategoryOptionsView'

const GraphicDesignOptionsPage = async props => {
  const { lang } = await props.params

  const [dictionary, session, result] = await Promise.all([
    getDictionary(lang),
    getServerSession(authOptions),
    getOptionsListPaginated({ category: 'GRAPHIC_DESIGN_DELIVERABLE', page: 1, limit: 200, locale: lang })
  ])

  const canManage = hasAnyPermission(session, ['options_graphic_design:manage'])

  return (
    <SingleCategoryOptionsView
      category='GRAPHIC_DESIGN_DELIVERABLE'
      initialOptions={result.success ? result.data.options : []}
      canWrite={canManage}
      canDelete={canManage}
      locale={lang}
      dictionary={dictionary.graphicDesignOptions}
      managementDictionary={dictionary.optionsManagement}
      icon='tabler-palette'
    />
  )
}

export default GraphicDesignOptionsPage
