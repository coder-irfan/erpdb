import { hasPermission } from '@/utils/rbac'

const normalizePermissions = userPermissions => {
  if (userPermissions instanceof Set) return userPermissions

  return new Set(Array.isArray(userPermissions) ? userPermissions : [])
}

export const filterNavByPermissions = (menuData, userPermissions, userRole) => {
  if (!Array.isArray(menuData)) return []

  const permissions = normalizePermissions(userPermissions)
  const accessContext = { permissions, roles: userRole }

  if (hasPermission(accessContext, '*')) return menuData

  return menuData.reduce((filteredItems, item) => {
    if (Array.isArray(item.children)) {
      const children = filterNavByPermissions(item.children, permissions, userRole)

      if (children.length > 0) filteredItems.push({ ...item, children })

      return filteredItems
    }

    if (Array.isArray(item.roles)) {
      const roles = Array.isArray(userRole) ? userRole : [userRole]

      if (!item.roles.some(role => roles.includes(role))) return filteredItems
    }

    const hasItemPermission = Array.isArray(item.anyOf)
      ? item.anyOf.some(permission => hasPermission(accessContext, permission))
      : hasPermission(accessContext, item.permission)

    if (hasItemPermission) filteredItems.push(item)

    return filteredItems
  }, [])
}

export const flattenNavigationItems = (menuData, parentLabels = [], inheritedIcon = null) => {
  if (!Array.isArray(menuData)) return []

  return menuData.flatMap(item => {
    const icon = item.icon || inheritedIcon
    const labels = [...parentLabels, item.label]

    if (Array.isArray(item.children)) {
      return flattenNavigationItems(item.children, labels, icon)
    }

    if (!item.href) return []

    return [
      {
        breadcrumb: labels.join(' / '),
        href: item.href,
        icon,
        label: item.label,
        parentLabels,
        permission: item.permission,
        anyOf: item.anyOf
      }
    ]
  })
}
