'use server'

import { revalidatePath } from 'next/cache'

import { safeParse } from 'valibot'

import { i18n } from '@/configs/i18n'
import { permissionMetadataByKey, permissionRegistry } from '@/data/permissionRegistry'
import { authorizeAction } from '@/libs/actionAuthorization'
import { prisma } from '@/libs/prisma'
import { getDictionary } from '@/utils/getDictionary'
import { createRolePermissionSchema, createRoleSchema } from '@/utils/validation/roleSchemas'

const ROLE_READ_PERMISSIONS = ['settings_roles:read']
const ROLE_CREATE_PERMISSIONS = ['settings_roles:create']
const ROLE_PERMISSION_UPDATE_PERMISSIONS = ['settings_roles:update_permissions']
const ROLE_STATUS_PERMISSIONS = ['settings_roles:change_status']
const ROLE_DELETE_PERMISSIONS = ['settings_roles:delete']

const normalizeLocale = locale => (i18n.locales.includes(locale) ? locale : i18n.defaultLocale)
const normalizeRoleName = role => String(role || '').trim().toLowerCase().replace(/[\s-]+/g, '_')
const isSuperAdmin = session => (session?.user?.roles || []).some(role => normalizeRoleName(role) === 'super_admin')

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

const validatePermissionDelegation = async (context, permissionIds) => {
  const permissions = await prisma.permission.findMany({
    where: { id: { in: permissionIds }, key: { not: '*' } },
    select: { id: true, key: true }
  })

  if (permissions.length !== permissionIds.length) return { valid: false, code: 'INVALID_PERMISSIONS' }
  if (isSuperAdmin(context.session)) return { valid: true, permissions }

  const heldPermissionKeys = new Set(context.session.user.permissions || [])

  const unauthorizedKeys = permissions
    .filter(permission => !heldPermissionKeys.has(permission.key))
    .map(permission => permission.key)

  return unauthorizedKeys.length > 0
    ? { valid: false, code: 'FORBIDDEN', unauthorizedKeys }
    : { valid: true, permissions }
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

export const getRolesWithPermissions = async (payload = {}) => {
  const context = await getActionContext(payload, ROLE_READ_PERMISSIONS)

  if (!context.authorized) return { success: false, code: context.code, error: context.error }

  try {
    const roles = await prisma.role.findMany({
      select: roleDetailsSelect,
      orderBy: [{ is_system: 'desc' }, { display_name: 'asc' }]
    })

    return { success: true, data: roles.map(normalizeRole) }
  } catch {
    return { success: false, code: 'ROLES_LOAD_FAILED', error: context.translations.messages.loadFailed }
  }
}

export const getPermissionsGroupedByModule = async (payload = {}) => {
  const context = await getActionContext(payload, ROLE_READ_PERMISSIONS)

  if (!context.authorized) return { success: false, code: context.code, error: context.error }

  try {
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
      select: { id: true, name: true }
    })

    if (!role) {
      return { success: false, code: 'ROLE_NOT_FOUND', error: context.translations.messages.roleNotFound }
    }

    if (role.name === 'super_admin') {
      return { success: false, code: 'PROTECTED_ROLE', error: context.translations.messages.protectedRole }
    }

    if (!isSuperAdmin(context.session) && context.session.user.roles.some(name => normalizeRoleName(name) === normalizeRoleName(role.name))) {
      await auditPermissionDelegationDenial(context, { roleId: role.id, reason: 'SELF_ROLE_EDIT' })

      return { success: false, status: 403, code: 'FORBIDDEN', error: context.translations.messages.forbidden }
    }

    const delegation = await validatePermissionDelegation(context, validation.output.permissionIds)

    if (!delegation.valid) {
      if (delegation.code === 'FORBIDDEN') {
        await auditPermissionDelegationDenial(context, {
          roleId: role.id,
          reason: 'PERMISSION_CEILING',
          unauthorizedKeys: delegation.unauthorizedKeys
        })

        return { success: false, status: 403, code: 'FORBIDDEN', error: context.translations.messages.forbidden }
      }

      return { success: false, code: 'INVALID_PERMISSIONS', error: context.translations.messages.invalidPermissions }
    }

    await prisma.$transaction(async transaction => {
      await transaction.rolepermission.deleteMany({ where: { role_id: role.id } })

      if (validation.output.permissionIds.length > 0) {
        await transaction.rolepermission.createMany({
          data: validation.output.permissionIds.map(permissionId => ({
            role_id: role.id,
            permission_id: permissionId
          }))
        })
      }

      await transaction.auditlog.create({
        data: {
          user_id: context.session.user.id,
          action: 'ROLE_PERMISSIONS_UPDATED',
          module: 'SETTINGS',
          details: { roleId: role.id, permissionCount: validation.output.permissionIds.length }
        }
      })
    })

    const updatedRole = await prisma.role.findUnique({ where: { id: role.id }, select: roleDetailsSelect })

    revalidateRolesPage()

    return {
      success: true,
      data: normalizeRole(updatedRole),
      message: context.translations.messages.permissionsUpdated
    }
  } catch {
    return { success: false, code: 'ROLE_UPDATE_FAILED', error: context.translations.messages.operationFailed }
  }
}

export const createRole = async payload => {
  const context = await getActionContext(payload, ROLE_CREATE_PERMISSIONS)

  if (!context.authorized) return { success: false, code: context.code, error: context.error }

  const validation = safeParse(createRoleSchema(context.translations.validation), {
    name: payload?.name,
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
    const existingRole = await prisma.role.findUnique({ where: { name: validation.output.name } })

    if (existingRole) {
      return { success: false, code: 'ROLE_EXISTS', error: context.translations.messages.roleExists }
    }

    const delegation = await validatePermissionDelegation(context, validation.output.permissionIds)

    if (!delegation.valid) {
      if (delegation.code === 'FORBIDDEN') {
        await auditPermissionDelegationDenial(context, {
          roleName: validation.output.name,
          reason: 'PERMISSION_CEILING',
          unauthorizedKeys: delegation.unauthorizedKeys
        })

        return { success: false, status: 403, code: 'FORBIDDEN', error: context.translations.messages.forbidden }
      }

      return { success: false, code: 'INVALID_PERMISSIONS', error: context.translations.messages.invalidPermissions }
    }

    const roleId = await prisma.$transaction(async transaction => {
      const role = await transaction.role.create({
        data: {
          name: validation.output.name,
          display_name: validation.output.displayName,
          description: validation.output.description || null,
          is_system: false,
          is_active: true
        },
        select: { id: true }
      })

      if (validation.output.permissionIds.length > 0) {
        await transaction.rolepermission.createMany({
          data: validation.output.permissionIds.map(permissionId => ({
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
          details: { roleId: role.id, roleName: validation.output.name }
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
    const role = await prisma.role.findUnique({
      where: { id: roleId },
      select: { id: true, name: true }
    })

    if (!role) {
      return { success: false, code: 'ROLE_NOT_FOUND', error: context.translations.messages.roleNotFound }
    }

    if (role.name === 'super_admin') {
      return { success: false, code: 'PROTECTED_ROLE', error: context.translations.messages.protectedRole }
    }

    await prisma.$transaction([
      prisma.role.update({ where: { id: role.id }, data: { is_active: isActive } }),
      prisma.auditlog.create({
        data: {
          user_id: context.session.user.id,
          action: 'ROLE_STATUS_UPDATED',
          module: 'SETTINGS',
          details: { roleId: role.id, roleName: role.name, isActive }
        }
      })
    ])

    const updatedRole = await prisma.role.findUnique({ where: { id: role.id }, select: roleDetailsSelect })

    revalidateRolesPage()

    return {
      success: true,
      data: normalizeRole(updatedRole),
      message: isActive ? context.translations.messages.roleActivated : context.translations.messages.roleDeactivated
    }
  } catch {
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
      select: { id: true, name: true, display_name: true, is_system: true, _count: { select: { users: true } } }
    })

    if (!role) {
      return { success: false, code: 'ROLE_NOT_FOUND', error: context.translations.messages.roleNotFound }
    }

    if (role.is_system || role.name === 'super_admin') {
      return { success: false, code: 'PROTECTED_ROLE', error: context.translations.messages.protectedRole }
    }

    if (role._count.users > 0) {
      return { success: false, code: 'ROLE_IN_USE', error: context.translations.messages.roleInUse }
    }

    await prisma.$transaction(async transaction => {
      await transaction.rolepermission.deleteMany({ where: { role_id: role.id } })
      await transaction.role.delete({ where: { id: role.id } })
      await transaction.auditlog.create({
        data: {
          user_id: context.session.user.id,
          action: 'ROLE_DELETED',
          module: 'SETTINGS',
          details: { roleId: role.id, roleName: role.name, displayName: role.display_name }
        }
      })
    })

    revalidateRolesPage()

    return { success: true, data: { id: role.id }, message: context.translations.messages.roleDeleted }
  } catch {
    return { success: false, code: 'ROLE_DELETE_FAILED', error: context.translations.messages.operationFailed }
  }
}
