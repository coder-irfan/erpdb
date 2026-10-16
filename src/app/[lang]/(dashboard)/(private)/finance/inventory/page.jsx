import { getServerSession } from 'next-auth'

import { authOptions } from '@/libs/auth'
import { getDictionary } from '@/utils/getDictionary'
import { hasAllPermissions, hasAnyPermission } from '@/utils/rbac'
import InventoryManagementView from '@/views/finance/inventory/InventoryManagementView'

const InventoryPage = async props => {
  const { lang } = await props.params
  const [dictionary, session] = await Promise.all([getDictionary(lang), getServerSession(authOptions)])

  return (
    <InventoryManagementView
      locale={lang}
      dictionary={dictionary.inventoryManagement}
      canCreate={hasAnyPermission(session, ['finance_inventory:create'])}
      canUpdate={hasAnyPermission(session, ['finance_inventory:update'])}
      canCreateMovement={hasAnyPermission(session, ['finance_inventory_movements:create'])}
      canViewMovements={hasAnyPermission(session, ['finance_inventory_movements:read'])}
      canAllocateExpense={hasAllPermissions(session, ['finance_expense:create', 'finance_expense:pay'])}
      canDelete={hasAnyPermission(session, ['finance_inventory:delete'])}
    />
  )
}

export default InventoryPage
