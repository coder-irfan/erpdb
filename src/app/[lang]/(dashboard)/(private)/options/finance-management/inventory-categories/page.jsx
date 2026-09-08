import { getServerSession } from 'next-auth'

import { authOptions } from '@/libs/auth'
import { getDictionary } from '@/utils/getDictionary'
import { hasAnyPermission } from '@/utils/rbac'
import InventoryCategoriesView from '@/views/options/finance/InventoryCategoriesView'

const InventoryCategoriesPage = async props => {
  const { lang } = await props.params
  const [dictionary, session] = await Promise.all([getDictionary(lang), getServerSession(authOptions)])

  const canManage = hasAnyPermission(session, ['options_inventory_categories:manage'])

  return <InventoryCategoriesView locale={lang} dictionary={dictionary.inventoryManagement} canWrite={canManage} canDelete={canManage} />
}

export default InventoryCategoriesPage
