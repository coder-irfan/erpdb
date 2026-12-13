'use server'

import { createHash } from 'node:crypto'

import { revalidatePath } from 'next/cache'


import { safeParse } from 'valibot'

import { i18n } from '@/configs/i18n'
import { expandRolePermissionKeys, permissionMetadataByKey, permissionRegistry } from '@/data/permissionRegistry'
import { authorizeAction } from '@/libs/actionAuthorization'
import { syncPermissionRegistry } from '@/libs/permissionRegistrySync'
import { prisma } from '@/libs/prisma'
import { getDictionary } from '@/utils/getDictionary'
import { createRolePermissionSchema, createRoleSchema } from '@/utils/validation/roleSchemas'

const ROLE_READ_PERMISSIONS = ['settings_roles:read']
const ROLE_CREATE_PERMISSIONS = ['settings_roles:create']
const ROLE_PERMISSION_UPDATE_PERMISSIONS = ['settings_roles:update_permissions']
const ROLE_STATUS_PERMISSIONS = ['settings_roles:change_status']
const ROLE_DELETE_PERMISSIONS = ['settings_roles:delete']

const BREAK_GLASS_PERMISSIONS = [
  'settings_roles:read',
  'settings_roles:create',
  'settings_roles:update_permissions',
  'settings_roles:change_status',
  'settings_roles:delete',
  'settings_users:read',
  'settings_users:invite',
  'settings_users:assign_role',
  'settings_users:change_status',
  'settings_users:revoke_invitation',
  'settings_users:remove_access'
]

const normalizeLocale = locale => (i18n.locales.includes(locale) ? locale : i18n.defaultLocale)

const normalizeRoleName = role =>
  String(role || '')
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, '_')

const roleKeyFromDisplayName = displayName => {
  const slug = String(displayName || '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .replace(/^[^a-z]+/, '')
    .slice(0, 50)
    .replace(/_+$/g, '')

  if (slug.length >= 3) return slug

  return `role_${createHash('sha256').update(String(displayName || '')).digest('hex').slice(0, 40)}`
}

const isSystemOwner = session =>
  (session?.user?.roles || []).some(role => normalizeRoleName(role) === 'system_owner')

const isFullAdministrator = session =>
  (session?.user?.roles || []).some(role => ['system_owner', 'super_admin'].includes(normalizeRoleName(role)))

const isLegacyPermission = permission => permissionMetadataByKey.get(permission.key)?.legacy === true
const sortKeys = keys => [...new Set(keys)].sort((first, second) => first.localeCompare(second))
const getEffectivePermissionKeys = permissionKeys => new Set(expandRolePermissionKeys(permissionKeys))

const isBreakGlassRole = role => {
  if (['system_owner', 'super_admin'].includes(normalizeRoleName(role.name))) return true

  const effectivePermissions = getEffectivePermissionKeys(
    role.role_permissions?.map(rolePermission => rolePermission.permission.key) ?? []
  )

  return BREAK_GLASS_PERMISSIONS.every(permission => effectivePermissions.has(permission))
}

const rolePermissionSelect = {
  id: true,
  name: true,
  is_system: true,
  is_active: true,
  role_permissions: {
    select: {
      permission: { select: { id: true, key: true } }
    }
  }
}

const getAffectedActiveUsers = async (client, roleId) => {
  const [count, users] = await Promise.all([
    client.user.count({ where: { account_status: 'ACTIVE', roles: { some: { id: roleId } } } }),
    client.user.findMany({
      where: { account_status: 'ACTIVE', roles: { some: { id: roleId } } },
      select: { id: true, name: true, email: true },
      orderBy: [{ name: 'asc' }, { email: 'asc' }],
      take: 25
    })
  ])

  return { count, users }
}

const assertNotFinalActiveBreakGlassRole = async (transaction, role) => {
  if (!role.is_active || !isBreakGlassRole(role)) return

  const activeRoles = await transaction.role.findMany({
    where: { is_active: true },
    select: rolePermissionSelect
  })

  const activeBreakGlassRoles = activeRoles.filter(isBreakGlassRole)

  if (activeBreakGlassRoles.length <= 1) throw new Error('FINAL_ACTIVE_BREAK_GLASS_ROLE')
}

const auditPermissionDelegationDenial = async (context, details) => {
  try {
    await prisma.auditlog.create({
      data: {
        user_id: context.session.user.id,
        action: 'ROLE_PERMISSION_DELEGATION_DENIED',
        module: 'SETTINGS',
        details
      }
    })
  } catch (error) {
    console.error('A denied role permission change could not be written to the audit log.', error)
  }
}

const validatePermissionDelegation = async (context, permissionIds, existingLegacyPermissionIds = []) => {
  const submittedPermissionIds = [...new Set(permissionIds)]
  const retainedLegacyPermissionIds = [...new Set(existingLegacyPermissionIds)]

  const permissions = await prisma.permission.findMany({
    where: { id: { in: [...submittedPermissionIds, ...retainedLegacyPermissionIds] }, key: { not: '*' } },
    select: { id: true, key: true }
  })

  const permissionsById = new Map(permissions.map(permission => [permission.id, permission]))

  if (submittedPermissionIds.some(permissionId => !permissionsById.has(permissionId))) {
    return { valid: false, code: 'INVALID_PERMISSIONS' }
  }

  if (
    submittedPermissionIds.some(permissionId => !permissionMetadataByKey.has(permissionsById.get(permissionId).key))
  ) {
    return { valid: false, code: 'INVALID_PERMISSIONS' }
  }

  const retainedLegacyPermissionIdSet = new Set(retainedLegacyPermissionIds)

  const addedLegacyPermissions = submittedPermissionIds
    .map(permissionId => permissionsById.get(permissionId))
    .filter(permission => isLegacyPermission(permission) && !retainedLegacyPermissionIdSet.has(permission.id))

  if (addedLegacyPermissions.length > 0) {
    return { valid: false, code: 'LEGACY_PERMISSION_RESTRICTED' }
  }

  const finalPermissionIds = sortKeys([
    ...submittedPermissionIds.filter(permissionId => !isLegacyPermission(permissionsById.get(permissionId))),
    ...retainedLegacyPermissionIds
  ])

  const finalPermissions = finalPermissionIds.map(permissionId => permissionsById.get(permissionId)).filter(Boolean)

  if (finalPermissions.length !== finalPermissionIds.length) return { valid: false, code: 'INVALID_PERMISSIONS' }
  if (isFullAdministrator(context.session))
    return { valid: true, permissions: finalPermissions, permissionIds: finalPermissionIds }

  const heldPermissionKeys = getEffectivePermissionKeys(context.session.user.permissions || [])

  const unauthorizedKeys = finalPermissions
    .filter(permission => !heldPermissionKeys.has(permission.key))
    .map(permission => permission.key)

  return unauthorizedKeys.length > 0
    ? { valid: false, code: 'FORBIDDEN', unauthorizedKeys }
    : { valid: true, permissions: finalPermissions, permissionIds: finalPermissionIds }
}

const getActionContext = async (payload, permissions) => {
  const locale = normalizeLocale(payload?.locale)
  const dictionary = await getDictionary(locale)
  const authorization = await authorizeAction(permissions)
  const translations = dictionary.rolesPermissions

  if (!authorization.authorized) {
    const error =
      authorization.code === 'UNAUTHENTICATED' ? translations.messages.unauthenticated : translations.messages.forbidden

    return { authorized: false, error, code: authorization.code, translations }
  }

  return { authorized: true, session: authorization.session, translations }
}

const normalizePermission = permission => ({
  id: permission.id,
  key: permission.key,
  module: permission.module,
  description: permission.description,
  section: permissionMetadataByKey.get(permission.key)?.section || 'Other permissions'
})

const normalizeRole = role => ({
  id: role.id,
  name: role.name,
  displayName: role.display_name,
  description: role.description,
  isSystem: role.is_system,
  isActive: role.is_active,
  userCount: role._count?.users ?? 0,
  permissions: role.role_permissions?.map(item => normalizePermission(item.permission)) ?? [],
  createdAt: role.created_at.toISOString(),
  updatedAt: role.updated_at.toISOString()
})

const ROLE_DISPLAY_PRIORITY = { system_owner: 0, super_admin: 1 }

const sortRolesForManagement = roles =>
  [...roles].sort((first, second) => {
    const firstPriority = ROLE_DISPLAY_PRIORITY[first.name] ?? 2
    const secondPriority = ROLE_DISPLAY_PRIORITY[second.name] ?? 2

    return firstPriority - secondPriority || first.display_name.localeCompare(second.display_name)
  })

const roleDetailsSelect = {
  id: true,
  name: true,
  display_name: true,
  description: true,
  is_system: true,
  is_active: true,
  created_at: true,
  updated_at: true,
  role_permissions: {
    select: {
      permission: {
        select: {
          id: true,
          key: true,
          module: true,
          description: true
        }
      }
    },
    orderBy: { permission: { key: 'asc' } }
  },
  _count: { select: { users: true } }
}

const revalidateRolesPage = () => revalidatePath('/[lang]/setup/roles', 'page')
const revalidateDashboardPage = () => revalidatePath('/[lang]/dashboard', 'page')

export const getRolesWithPermissions = async (payload = {}) => {
  const context = await getActionContext(payload, ROLE_READ_PERMISSIONS)

  if (!context.authorized) return { success: false, code: context.code, error: context.error }

  try {
    const roles = await prisma.role.findMany({
      select: roleDetailsSelect,
      orderBy: [{ is_system: 'desc' }, { display_name: 'asc' }]
    })

    return { success: true, data: sortRolesForManagement(roles).map(normalizeRole) }
  } catch {
    return { success: false, code: 'ROLES_LOAD_FAILED', error: context.translations.messages.loadFailed }
  }
}

export const getPermissionsGroupedByModule = async (payload = {}) => {
  const context = await getActionContext(payload, ROLE_READ_PERMISSIONS)

  if (!context.authorized) return { success: false, code: context.code, error: context.error }

  try {
    await syncPermissionRegistry(prisma)

    const permissions = await prisma.permission.findMany({
      select: { id: true, key: true, module: true, description: true },
      orderBy: [{ module: 'asc' }, { key: 'asc' }]
    })

    const visibleOrder = new Map(
      permissionRegistry.filter(permission => permission.visible).map((permission, index) => [permission.key, index])
    )

    const normalizedPermissions = permissions
      .filter(permission => permissionMetadataByKey.get(permission.key)?.visible !== false)
      .map(normalizePermission)
      .sort((first, second) => {
        const firstOrder = visibleOrder.get(first.key) ?? Number.MAX_SAFE_INTEGER
        const secondOrder = visibleOrder.get(second.key) ?? Number.MAX_SAFE_INTEGER

        return firstOrder - secondOrder || first.key.localeCompare(second.key)
      })

    const groupedPermissions = normalizedPermissions.reduce((groups, permission) => {
      const metadata = permissionMetadataByKey.get(permission.key)
      const moduleName = metadata?.module || permission.module || 'Other'
      const existingGroup = groups.find(group => group.module === moduleName)

      if (existingGroup) {
        existingGroup.permissions.push(normalizePermission(permission))
      } else {
        groups.push({ module: moduleName, permissions: [permission] })
      }

      return groups
    }, [])

    return {
      success: true,
      data: groupedPermissions.map(group => ({
        ...group,
        sections: group.permissions.reduce((sections, permission) => {
          const existingSection = sections.find(section => section.name === permission.section)

          if (existingSection) existingSection.permissions.push(permission)
          else sections.push({ name: permission.section, permissions: [permission] })

          return sections
        }, [])
      }))
    }
  } catch {
    return { success: false, code: 'PERMISSIONS_LOAD_FAILED', error: context.translations.messages.loadFailed }
  }
}

export const updateRolePermissions = async payload => {
  const context = await getActionContext(payload, ROLE_PERMISSION_UPDATE_PERMISSIONS)

  if (!context.authorized) return { success: false, code: context.code, error: context.error }

  const validation = safeParse(createRolePermissionSchema(context.translations.validation), {
    roleId: payload?.roleId,
    permissionIds: Array.isArray(payload?.permissionIds) ? [...new Set(payload.permissionIds)] : payload?.permissionIds
  })

  if (!validation.success) {
    return {
      success: false,
      code: 'VALIDATION_ERROR',
      error: validation.issues[0]?.message || context.translations.validation.invalidSubmission
    }
  }

  try {
    const role = await prisma.role.findUnique({
      where: { id: validation.output.roleId },
      select: rolePermissionSelect
    })

    if (!role) {
      return { success: false, code: 'ROLE_NOT_FOUND', error: context.translations.messages.roleNotFound }
    }

    if (role.name === 'system_owner') {
      return {
        success: false,
        code: 'SYSTEM_OWNER_PROTECTED',
        error: context.translations.messages.systemOwnerRoleProtected
      }
    }

    if (role.name === 'super_admin' && !isSystemOwner(context.session)) {
      return {
        success: false,
        code: 'SUPER_ADMIN_RESTRICTED',
        error: context.translations.messages.superAdminManagementRestricted
      }
    }

    if (
      !isFullAdministrator(context.session) &&
      context.session.user.roles.some(name => normalizeRoleName(name) === normalizeRoleName(role.name))
    ) {
      await auditPermissionDelegationDenial(context, { roleId: role.id, reason: 'SELF_ROLE_EDIT' })

      return { success: false, status: 403, code: 'FORBIDDEN', error: context.translations.messages.forbidden }
    }

    const previousPermissionKeys = sortKeys(role.role_permissions.map(item => item.permission.key))

    const existingLegacyPermissionIds = role.role_permissions
      .filter(item => isLegacyPermission(item.permission))
      .map(item => item.permission.id)

    const delegation = await validatePermissionDelegation(
      context,
      validation.output.permissionIds,
      existingLegacyPermissionIds
    )

    if (!delegation.valid) {
      if (delegation.code === 'FORBIDDEN') {
        await auditPermissionDelegationDenial(context, {
          roleId: role.id,
          reason: 'PERMISSION_CEILING',
          unauthorizedKeys: delegation.unauthorizedKeys
        })

        return { success: false, status: 403, code: 'FORBIDDEN', error: context.translations.messages.forbidden }
      }

      return {
        success: false,
        code: delegation.code,
        error:
          delegation.code === 'LEGACY_PERMISSION_RESTRICTED'
            ? context.translations.messages.legacyPermissionRestricted
            : context.translations.messages.invalidPermissions
      }
    }

    const nextPermissionKeys = sortKeys(delegation.permissions.map(permission => permission.key))
    const addedPermissionKeys = nextPermissionKeys.filter(permission => !previousPermissionKeys.includes(permission))
    const removedPermissionKeys = previousPermissionKeys.filter(permission => !nextPermissionKeys.includes(permission))
    const previousPermissionIds = new Set(role.role_permissions.map(item => item.permission.id))
    const nextPermissionIdSet = new Set(delegation.permissionIds)
    const addedPermissionIds = delegation.permissionIds.filter(permissionId => !previousPermissionIds.has(permissionId))
    const removedPermissionIds = [...previousPermissionIds].filter(permissionId => !nextPermissionIdSet.has(permissionId))

    // Hostinger's remote MySQL connections can take longer than Prisma's
    // default interactive-transaction window. This small, batched diff does
    // not hold a transaction open while application code is running.
    await prisma.$transaction(
      [
        ...(removedPermissionIds.length > 0
          ? [prisma.rolepermission.deleteMany({ where: { role_id: role.id, permission_id: { in: removedPermissionIds } } })]
          : []),
        ...(addedPermissionIds.length > 0
          ? [
              prisma.rolepermission.createMany({
                data: addedPermissionIds.map(permissionId => ({
                  role_id: role.id,
                  permission_id: permissionId
                })),
                skipDuplicates: true
              })
            ]
          : []),
        prisma.auditlog.create({
          data: {
            user_id: context.session.user.id,
            action: 'ROLE_PERMISSIONS_UPDATED',
            module: 'SETTINGS',
            details: {
              roleId: role.id,
              previousPermissionKeys,
              nextPermissionKeys,
              addedPermissionKeys,
              removedPermissionKeys,
              retainedLegacyPermissionKeys: previousPermissionKeys.filter(
                permission => permissionMetadataByKey.get(permission)?.legacy
              )
            }
          }
        })
      ],
      { maxWait: 10_000, timeout: 30_000 }
    )

    const updatedRole = await prisma.role.findUnique({ where: { id: role.id }, select: roleDetailsSelect })

    revalidateRolesPage()
    revalidateDashboardPage()

    return {
      success: true,
      data: normalizeRole(updatedRole),
      message: context.translations.messages.permissionsUpdated
    }
  } catch (error) {
    console.error('Role permission update failed.', {
      roleId: validation.output.roleId,
      code: error?.code,
      message: error instanceof Error ? error.message : String(error)
    })

    return { success: false, code: 'ROLE_UPDATE_FAILED', error: context.translations.messages.operationFailed }
  }
}

export const createRole = async payload => {
  const context = await getActionContext(payload, ROLE_CREATE_PERMISSIONS)

  if (!context.authorized) return { success: false, code: context.code, error: context.error }

  const validation = safeParse(createRoleSchema(context.translations.validation), {
    displayName: payload?.displayName,
    description: payload?.description ?? '',
    permissionIds: Array.isArray(payload?.permissionIds) ? [...new Set(payload.permissionIds)] : payload?.permissionIds
  })

  if (!validation.success) {
    return {
      success: false,
      code: 'VALIDATION_ERROR',
      error: validation.issues[0]?.message || context.translations.validation.invalidSubmission
    }
  }

  try {
    const roleName = roleKeyFromDisplayName(validation.output.displayName)

    const existingRole = await prisma.role.findFirst({
      where: { OR: [{ name: roleName }, { display_name: validation.output.displayName }] },
      select: { id: true }
    })

    if (existingRole) {
      return { success: false, code: 'ROLE_EXISTS', error: context.translations.messages.roleExists }
    }

    const delegation = await validatePermissionDelegation(context, validation.output.permissionIds)

    if (!delegation.valid) {
      if (delegation.code === 'FORBIDDEN') {
        await auditPermissionDelegationDenial(context, {
          roleName,
          reason: 'PERMISSION_CEILING',
          unauthorizedKeys: delegation.unauthorizedKeys
        })

        return { success: false, status: 403, code: 'FORBIDDEN', error: context.translations.messages.forbidden }
      }

      return {
        success: false,
        code: delegation.code,
        error:
          delegation.code === 'LEGACY_PERMISSION_RESTRICTED'
            ? context.translations.messages.legacyPermissionRestricted
            : context.translations.messages.invalidPermissions
      }
    }

    const roleId = await prisma.$transaction(async transaction => {
      const role = await transaction.role.create({
        data: {
          name: roleName,
          display_name: validation.output.displayName,
          description: validation.output.description || null,
          is_system: false,
          is_active: true
        },
        select: { id: true }
      })

      if (delegation.permissionIds.length > 0) {
        await transaction.rolepermission.createMany({
          data: delegation.permissionIds.map(permissionId => ({
            role_id: role.id,
            permission_id: permissionId
          }))
        })
      }

      await transaction.auditlog.create({
        data: {
          user_id: context.session.user.id,
          action: 'ROLE_CREATED',
          module: 'SETTINGS',
          details: {
            roleId: role.id,
            roleName,
            permissionKeys: sortKeys(delegation.permissions.map(permission => permission.key))
          }
        }
      })

      return role.id
    })

    const createdRole = await prisma.role.findUnique({ where: { id: roleId }, select: roleDetailsSelect })

    revalidateRolesPage()

    return { success: true, data: normalizeRole(createdRole), message: context.translations.messages.roleCreated }
  } catch {
    return { success: false, code: 'ROLE_CREATE_FAILED', error: context.translations.messages.operationFailed }
  }
}

export const toggleRoleStatus = async payload => {
  const context = await getActionContext(payload, ROLE_STATUS_PERMISSIONS)

  if (!context.authorized) return { success: false, code: context.code, error: context.error }

  const roleId = typeof payload?.roleId === 'string' ? payload.roleId.trim() : ''
  const isActive = payload?.isActive

  if (!roleId || typeof isActive !== 'boolean') {
    return { success: false, code: 'INVALID_ROLE_STATUS', error: context.translations.messages.invalidRoleStatus }
  }

  try {
    const role = await prisma.role.findUnique({ where: { id: roleId }, select: rolePermissionSelect })

    if (!role) {
      return { success: false, code: 'ROLE_NOT_FOUND', error: context.translations.messages.roleNotFound }
    }

    if (['system_owner', 'super_admin'].includes(role.name)) {
      return { success: false, code: 'PROTECTED_ROLE', error: context.translations.messages.protectedRole }
    }

    const affectedUsers =
      !isActive && !role.is_system ? await getAffectedActiveUsers(prisma, role.id) : { count: 0, users: [] }

    if (!isActive && !role.is_system && payload?.confirmDeactivation !== true) {
      return {
        success: false,
        code: 'ROLE_DEACTIVATION_CONFIRMATION_REQUIRED',
        error: context.translations.messages.roleDeactivationConfirmationRequired,
        data: { affectedUserCount: affectedUsers.count, affectedUsers: affectedUsers.users }
      }
    }

    await prisma.$transaction(async transaction => {
      const currentRole = await transaction.role.findUnique({ where: { id: role.id }, select: rolePermissionSelect })

      if (!currentRole) throw new Error('ROLE_NOT_FOUND')
      if (!isActive) await assertNotFinalActiveBreakGlassRole(transaction, currentRole)

      await transaction.role.update({ where: { id: currentRole.id }, data: { is_active: isActive } })
      await transaction.auditlog.create({
        data: {
          user_id: context.session.user.id,
          action: 'ROLE_STATUS_UPDATED',
          module: 'SETTINGS',
          details: {
            roleId: currentRole.id,
            roleName: currentRole.name,
            previousIsActive: currentRole.is_active,
            nextIsActive: isActive,
            affectedActiveUserCount: affectedUsers.count,
            affectedActiveUsers: affectedUsers.users
          }
        }
      })
    })

    const updatedRole = await prisma.role.findUnique({ where: { id: role.id }, select: roleDetailsSelect })

    revalidateRolesPage()

    return {
      success: true,
      data: normalizeRole(updatedRole),
      message: isActive ? context.translations.messages.roleActivated : context.translations.messages.roleDeactivated
    }
  } catch (error) {
    if (error?.message === 'FINAL_ACTIVE_BREAK_GLASS_ROLE') {
      return {
        success: false,
        code: 'FINAL_ACTIVE_BREAK_GLASS_ROLE',
        error: context.translations.messages.finalActiveAdministrativeRole
      }
    }

    return { success: false, code: 'ROLE_STATUS_FAILED', error: context.translations.messages.operationFailed }
  }
}

export const deleteRole = async payload => {
  const context = await getActionContext(payload, ROLE_DELETE_PERMISSIONS)

  if (!context.authorized) return { success: false, code: context.code, error: context.error }

  const roleId = typeof payload?.roleId === 'string' ? payload.roleId.trim() : ''

  if (!roleId) {
    return { success: false, code: 'ROLE_NOT_FOUND', error: context.translations.messages.roleNotFound }
  }

  try {
    const role = await prisma.role.findUnique({
      where: { id: roleId },
      select: { ...rolePermissionSelect, display_name: true, _count: { select: { users: true } } }
    })

    if (!role) {
      return { success: false, code: 'ROLE_NOT_FOUND', error: context.translations.messages.roleNotFound }
    }

    if (role.is_system || ['system_owner', 'super_admin'].includes(role.name)) {
      return { success: false, code: 'PROTECTED_ROLE', error: context.translations.messages.protectedRole }
    }

    if (role._count.users > 0) {
      return { success: false, code: 'ROLE_IN_USE', error: context.translations.messages.roleInUse }
    }

    await prisma.$transaction(async transaction => {
      const currentRole = await transaction.role.findUnique({ where: { id: role.id }, select: rolePermissionSelect })

      if (!currentRole) throw new Error('ROLE_NOT_FOUND')
      await assertNotFinalActiveBreakGlassRole(transaction, currentRole)
      await transaction.rolepermission.deleteMany({ where: { role_id: currentRole.id } })
      await transaction.role.delete({ where: { id: currentRole.id } })
      await transaction.auditlog.create({
        data: {
          user_id: context.session.user.id,
          action: 'ROLE_DELETED',
          module: 'SETTINGS',
          details: {
            roleId: currentRole.id,
            roleName: currentRole.name,
            displayName: role.display_name,
            previousIsActive: currentRole.is_active,
            permissionKeys: sortKeys(currentRole.role_permissions.map(item => item.permission.key))
          }
        }
      })
    })

    revalidateRolesPage()

    return { success: true, data: { id: role.id }, message: context.translations.messages.roleDeleted }
  } catch (error) {
    if (error?.message === 'FINAL_ACTIVE_BREAK_GLASS_ROLE') {
      return {
        success: false,
        code: 'FINAL_ACTIVE_BREAK_GLASS_ROLE',
        error: context.translations.messages.finalActiveAdministrativeRole
      }
    }

    return { success: false, code: 'ROLE_DELETE_FAILED', error: context.translations.messages.operationFailed }
  }
}
