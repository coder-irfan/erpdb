'use server'

import { createHash, randomBytes } from 'node:crypto'

import { revalidatePath } from 'next/cache'

import { safeParse } from 'valibot'

import { i18n } from '@/configs/i18n'
import { expandRolePermissionKeys } from '@/data/permissionRegistry'
import { authorizeAction } from '@/libs/actionAuthorization'
import { sendUserInvitationEmail } from '@/libs/mailer'
import { prisma } from '@/libs/prisma'
import { getDictionary } from '@/utils/getDictionary'
import {
  createAssignUserRoleSchema,
  createInviteUserSchema,
  createUserStatusSchema
} from '@/utils/validation/roleSchemas'

const USER_READ_PERMISSIONS = ['settings_users:read']
const USER_INVITE_PERMISSIONS = ['settings_users:invite']
const USER_ROLE_PERMISSIONS = ['settings_users:assign_role']
const USER_STATUS_PERMISSIONS = ['settings_users:change_status']
const USER_REVOKE_PERMISSIONS = ['settings_users:revoke_invitation']
const USER_REMOVE_ACCESS_PERMISSIONS = ['settings_users:remove_access']
const USER_DELETE_PERMISSIONS = ['settings_users:remove_access']
const INVITATION_EXPIRATION_MS = 48 * 60 * 60 * 1000
const SYSTEM_OWNER_ROLE = 'system_owner'
const SUPER_ADMIN_ROLE = 'super_admin'

const normalizeLocale = locale => (i18n.locales.includes(locale) ? locale : i18n.defaultLocale)
const isSystemOwner = session => session?.user?.roles?.includes(SYSTEM_OWNER_ROLE) === true
const isSuperAdmin = session => session?.user?.roles?.includes(SUPER_ADMIN_ROLE) === true
const isFullAdministrator = session => isSystemOwner(session) || isSuperAdmin(session)
const userHasRole = (user, roleName) => user.roles.some(role => role.name === roleName)
const sortRoles = roles => [...roles].sort((first, second) => first.id.localeCompare(second.id))
const getEffectivePermissionKeys = permissionKeys => new Set(expandRolePermissionKeys(permissionKeys))

const roleAssignmentSelect = {
  id: true,
  name: true,
  is_active: true,
  role_permissions: { select: { permission: { select: { key: true } } } }
}

const hasStrictPermissionCeiling = (session, role) => {
  if (isFullAdministrator(session)) return true

  const actorPermissions = getEffectivePermissionKeys(session?.user?.permissions || [])

  const targetPermissions = getEffectivePermissionKeys(
    role.role_permissions?.map(rolePermission => rolePermission.permission.key) ?? []
  )

  return (
    targetPermissions.size < actorPermissions.size &&
    [...targetPermissions].every(permission => actorPermissions.has(permission))
  )
}

const auditRoleAssignmentDenial = async (context, details) => {
  await prisma.auditlog
    .create({
      data: {
        user_id: context.session.user.id,
        action: 'USER_ROLE_ASSIGNMENT_DENIED',
        module: 'SETTINGS',
        details
      }
    })
    .catch(() => undefined)
}

const getActionContext = async (payload, permissions) => {
  const locale = normalizeLocale(payload?.locale)
  const dictionary = await getDictionary(locale)
  const authorization = await authorizeAction(permissions)
  const translations = dictionary.rolesPermissions

  if (!authorization.authorized) {
    const error =
      authorization.code === 'UNAUTHENTICATED' ? translations.messages.unauthenticated : translations.messages.forbidden

    return { authorized: false, error, code: authorization.code, locale, translations }
  }

  return { authorized: true, session: authorization.session, locale, translations }
}

const hashInvitationToken = token => createHash('sha256').update(token).digest('hex')
const getInvitationIdentifier = userId => `invite:${userId}`

const isUnacceptedInvitation = user =>
  user.account_status === 'PENDING_ACTIVATION' ||
  (user.account_status === 'INACTIVE' &&
    !user.emailVerified &&
    !user.password_hash &&
    !user.last_login_at &&
    (user._count?.accounts ?? 0) === 0)

const deleteUnacceptedInvitation = async (transaction, user) => {
  await transaction.verificationToken.deleteMany({ where: { identifier: getInvitationIdentifier(user.id) } })
  await transaction.session.deleteMany({ where: { userId: user.id } })
  await transaction.useractivesession.deleteMany({ where: { user_id: user.id } })
  await transaction.hrmstaff.updateMany({ where: { user_id: user.id }, data: { user_id: null } })

  const deletedUser = await transaction.user.deleteMany({
    where: {
      id: user.id,
      OR: [
        { account_status: 'PENDING_ACTIVATION' },
        {
          account_status: 'INACTIVE',
          emailVerified: null,
          password_hash: null,
          last_login_at: null,
          accounts: { none: {} }
        }
      ]
    }
  })

  if (deletedUser.count !== 1) throw new Error('INVITATION_NOT_PENDING')
}

const userDetailsSelect = {
  id: true,
  name: true,
  email: true,
  image: true,
  account_status: true,
  created_at: true,
  updated_at: true,
  roles: {
    select: { id: true, name: true, display_name: true },
    orderBy: { display_name: 'asc' }
  },
  created_by: {
    select: {
      id: true,
      name: true,
      email: true,
      roles: {
        select: { name: true, display_name: true },
        orderBy: { display_name: 'asc' }
      }
    }
  },
  staff: {
    select: {
      id: true,
      first_name: true,
      last_name: true,
      email: true,
      profile_image: true,
      position: true,
      status: true
    }
  }
}

const normalizeUser = (user, currentUserId) => ({
  id: user.id,
  name: user.name,
  email: user.email,
  image: user.image,
  profile_image: user.staff?.profile_image || user.image || null,
  status: user.account_status,
  roles: user.roles.map(role => ({ id: role.id, name: role.name, displayName: role.display_name })),
  invitedBy: user.created_by
    ? {
        id: user.created_by.id,
        name: user.created_by.name,
        email: user.created_by.email,
        roleDisplayName:
          user.created_by.roles.find(role => role.name === SYSTEM_OWNER_ROLE)?.display_name ||
          user.created_by.roles.find(role => role.name === SUPER_ADMIN_ROLE)?.display_name ||
          user.created_by.roles[0]?.display_name ||
          null
      }
    : null,
  staff: user.staff
    ? {
        id: user.staff.id,
        name: `${user.staff.first_name} ${user.staff.last_name}`.trim(),
        email: user.staff.email,
        position: user.staff.position,
        status: user.staff.status
      }
    : null,
  isCurrentUser: user.id === currentUserId,
  isSystemOwner: userHasRole(user, SYSTEM_OWNER_ROLE),
  isSuperAdmin: userHasRole(user, SUPER_ADMIN_ROLE),
  createdAt: user.created_at.toISOString(),
  updatedAt: user.updated_at.toISOString()
})

const getNormalizedUser = async (userId, currentUserId) => {
  const user = await prisma.user.findUnique({ where: { id: userId }, select: userDetailsSelect })

  return user ? normalizeUser(user, currentUserId) : null
}

const revalidateRolesPage = () => revalidatePath('/[lang]/setup/roles', 'page')

export const getUsersWithRoles = async (payload = {}) => {
  const context = await getActionContext(payload, USER_READ_PERMISSIONS)

  if (!context.authorized) return { success: false, code: context.code, error: context.error }

  try {
    const users = await prisma.user.findMany({
      select: userDetailsSelect,
      orderBy: { created_at: 'desc' }
    })

    return { success: true, data: users.map(user => normalizeUser(user, context.session.user.id)) }
  } catch {
    return { success: false, code: 'USERS_LOAD_FAILED', error: context.translations.messages.loadFailed }
  }
}

export const getAvailableStaffForInvitation = async (payload = {}) => {
  const context = await getActionContext(payload, USER_INVITE_PERMISSIONS)

  if (!context.authorized) return { success: false, code: context.code, error: context.error }

  try {
    const staff = await prisma.hrmstaff.findMany({
      where: { user_id: null, status: 'ACTIVE' },
      select: { id: true, first_name: true, last_name: true, email: true, position: true },
      orderBy: [{ first_name: 'asc' }, { last_name: 'asc' }]
    })

    return {
      success: true,
      data: staff.map(employee => ({
        id: employee.id,
        name: `${employee.first_name} ${employee.last_name}`.trim(),
        email: employee.email,
        position: employee.position
      }))
    }
  } catch {
    return { success: false, code: 'STAFF_LOAD_FAILED', error: context.translations.messages.loadFailed }
  }
}

export const inviteUser = async payload => {
  const context = await getActionContext(payload, USER_INVITE_PERMISSIONS)

  if (!context.authorized) return { success: false, code: context.code, error: context.error }

  const validation = safeParse(createInviteUserSchema(context.translations.validation), {
    name: payload?.name,
    email: payload?.email,
    roleId: payload?.roleId,
    staffId: payload?.staffId || null
  })

  if (!validation.success) {
    return {
      success: false,
      code: 'VALIDATION_ERROR',
      error: validation.issues[0]?.message || context.translations.validation.invalidSubmission
    }
  }

  try {
    const [existingUser, role, staff] = await Promise.all([
      prisma.user.findUnique({
        where: { email: validation.output.email },
        select: {
          id: true,
          account_status: true,
          emailVerified: true,
          password_hash: true,
          last_login_at: true,
          _count: { select: { accounts: true } }
        }
      }),
      prisma.role.findUnique({
        where: { id: validation.output.roleId },
        select: roleAssignmentSelect
      }),
      validation.output.staffId
        ? prisma.hrmstaff.findUnique({
            where: { id: validation.output.staffId },
            select: { id: true, user_id: true, status: true }
          })
        : Promise.resolve(null)
    ])

    if (existingUser && !isUnacceptedInvitation(existingUser)) {
      return { success: false, code: 'EMAIL_EXISTS', error: context.translations.messages.emailExists }
    }

    if (!role || !role.is_active) {
      return { success: false, code: 'ROLE_NOT_FOUND', error: context.translations.messages.roleNotFound }
    }

    if (role.name === SYSTEM_OWNER_ROLE) {
      return {
        success: false,
        code: 'SYSTEM_OWNER_ROLE_RESTRICTED',
        error: context.translations.messages.systemOwnerAssignmentRestricted
      }
    }

    if (role.name === SUPER_ADMIN_ROLE && !isSystemOwner(context.session)) {
      return { success: false, code: 'SUPER_ADMIN_REQUIRED', error: context.translations.messages.superAdminAssignment }
    }

    if (!hasStrictPermissionCeiling(context.session, role)) {
      await auditRoleAssignmentDenial(context, {
        operation: 'USER_INVITATION',
        targetRoleId: role.id,
        targetRoleName: role.name,
        reason: 'PERMISSION_CEILING'
      })

      return {
        success: false,
        code: 'ROLE_PERMISSION_CEILING',
        error: context.translations.messages.rolePermissionCeiling
      }
    }

    if (validation.output.staffId && (!staff || staff.user_id || staff.status !== 'ACTIVE')) {
      return { success: false, code: 'STAFF_UNAVAILABLE', error: context.translations.messages.staffUnavailable }
    }

    const invitationToken = randomBytes(32).toString('base64url')
    const storedToken = hashInvitationToken(invitationToken)
    const invitationExpires = new Date(Date.now() + INVITATION_EXPIRATION_MS)

    const userId = await prisma.$transaction(async transaction => {
      if (existingUser) await deleteUnacceptedInvitation(transaction, existingUser)

      const user = await transaction.user.create({
        data: {
          name: validation.output.name,
          email: validation.output.email,
          account_status: 'PENDING_ACTIVATION',
          created_by_id: context.session.user.id,
          locale: context.locale,
          roles: { connect: { id: role.id } }
        },
        select: { id: true }
      })

      if (validation.output.staffId) {
        const staffUpdate = await transaction.hrmstaff.updateMany({
          where: { id: validation.output.staffId, user_id: null, status: 'ACTIVE' },
          data: { user_id: user.id }
        })

        if (staffUpdate.count !== 1) throw new Error('STAFF_UNAVAILABLE')
      }

      await transaction.verificationToken.create({
        data: {
          identifier: getInvitationIdentifier(user.id),
          token: storedToken,
          expires: invitationExpires
        }
      })

      return user.id
    })

    try {
      await sendUserInvitationEmail(validation.output.email, invitationToken, context.locale, validation.output.name)
    } catch {
      await prisma
        .$transaction(async transaction => {
          await transaction.verificationToken.deleteMany({ where: { token: storedToken } })

          if (validation.output.staffId) {
            await transaction.hrmstaff.updateMany({
              where: { id: validation.output.staffId, user_id: userId },
              data: { user_id: null }
            })
          }

          await transaction.user.deleteMany({
            where: { id: userId, account_status: 'PENDING_ACTIVATION' }
          })
        })
        .catch(() => undefined)

      await prisma.auditlog
        .create({
          data: {
            user_id: context.session.user.id,
            action: 'USER_INVITATION_EMAIL_FAILED',
            module: 'SETTINGS',
            details: { email: validation.output.email }
          }
        })
        .catch(() => undefined)

      return {
        success: false,
        code: 'INVITATION_EMAIL_FAILED',
        error: context.translations.messages.invitationEmailFailed
      }
    }

    await prisma.auditlog
      .create({
        data: {
          user_id: context.session.user.id,
          action: 'USER_INVITED',
          module: 'SETTINGS',
          details: {
            invitedUserId: userId,
            targetUserName: validation.output.name,
            targetUserEmail: validation.output.email,
            previousRoleIds: [],
            nextRoleIds: [role.id],
            nextRoles: [{ id: role.id, name: role.name, displayName: role.display_name }],
            addedRoleIds: [role.id],
            removedRoleIds: [],
            roleAssignmentMode: 'INITIAL_SINGLE_ROLE',
            staffId: validation.output.staffId ?? null
          }
        }
      })
      .catch(() => undefined)

    const createdUser = await getNormalizedUser(userId, context.session.user.id)

    revalidateRolesPage()

    return {
      success: true,
      data: { user: createdUser },
      message: context.translations.messages.userInvited
    }
  } catch (error) {
    if (error?.message === 'STAFF_UNAVAILABLE') {
      return { success: false, code: 'STAFF_UNAVAILABLE', error: context.translations.messages.staffUnavailable }
    }

    if (error?.code === 'P2002') {
      return { success: false, code: 'EMAIL_EXISTS', error: context.translations.messages.emailExists }
    }

    return { success: false, code: 'USER_INVITE_FAILED', error: context.translations.messages.operationFailed }
  }
}

export const updateUserStatus = async payload => {
  const context = await getActionContext(payload, USER_STATUS_PERMISSIONS)

  if (!context.authorized) return { success: false, code: context.code, error: context.error }

  const validation = safeParse(createUserStatusSchema(context.translations.validation), {
    userId: payload?.userId,
    status: payload?.status
  })

  if (!validation.success) {
    return {
      success: false,
      code: 'VALIDATION_ERROR',
      error: validation.issues[0]?.message || context.translations.validation.invalidSubmission
    }
  }

  if (validation.output.userId === context.session.user.id) {
    return { success: false, code: 'SELF_PROTECTED', error: context.translations.messages.selfProtected }
  }

  try {
    const user = await prisma.user.findUnique({
      where: { id: validation.output.userId },
      select: { id: true, roles: { select: { name: true } } }
    })

    if (!user) {
      return { success: false, code: 'USER_NOT_FOUND', error: context.translations.messages.userNotFound }
    }

    if (userHasRole(user, SYSTEM_OWNER_ROLE)) {
      return {
        success: false,
        code: 'SYSTEM_OWNER_PROTECTED',
        error: context.translations.messages.systemOwnerProtected
      }
    }

    if (userHasRole(user, SUPER_ADMIN_ROLE) && !isSystemOwner(context.session)) {
      return {
        success: false,
        code: 'SUPER_ADMIN_PROTECTED',
        error: context.translations.messages.superAdminManagementRestricted
      }
    }

    await prisma.$transaction([
      prisma.user.update({
        where: { id: user.id },
        data: { account_status: validation.output.status }
      }),
      prisma.auditlog.create({
        data: {
          user_id: context.session.user.id,
          action: 'USER_STATUS_UPDATED',
          module: 'SETTINGS',
          details: {
            targetUserId: user.id,
            targetUserName: user.name,
            targetUserEmail: user.email,
            accountStatus: validation.output.status
          }
        }
      })
    ])

    const updatedUser = await getNormalizedUser(user.id, context.session.user.id)

    revalidateRolesPage()

    return { success: true, data: updatedUser, message: context.translations.messages.statusUpdated }
  } catch {
    return { success: false, code: 'USER_STATUS_UPDATE_FAILED', error: context.translations.messages.operationFailed }
  }
}

export const assignUserRole = async payload => {
  const context = await getActionContext(payload, USER_ROLE_PERMISSIONS)

  if (!context.authorized) return { success: false, code: context.code, error: context.error }

  const validation = safeParse(createAssignUserRoleSchema(context.translations.validation), {
    userId: payload?.userId,
    roleId: payload?.roleId
  })

  if (!validation.success) {
    return {
      success: false,
      code: 'VALIDATION_ERROR',
      error: validation.issues[0]?.message || context.translations.validation.invalidSubmission
    }
  }

  if (validation.output.userId === context.session.user.id) {
    return { success: false, code: 'SELF_PROTECTED', error: context.translations.messages.selfProtected }
  }

  try {
    const [user, role] = await Promise.all([
      prisma.user.findUnique({
        where: { id: validation.output.userId },
        select: { id: true, account_status: true, roles: { select: { id: true, name: true, display_name: true } } }
      }),
      prisma.role.findUnique({
        where: { id: validation.output.roleId },
        select: roleAssignmentSelect
      })
    ])

    if (!user) {
      return { success: false, code: 'USER_NOT_FOUND', error: context.translations.messages.userNotFound }
    }

    if (!role || !role.is_active) {
      return { success: false, code: 'ROLE_NOT_FOUND', error: context.translations.messages.roleNotFound }
    }

    if (userHasRole(user, SYSTEM_OWNER_ROLE)) {
      return {
        success: false,
        code: 'SYSTEM_OWNER_PROTECTED',
        error: context.translations.messages.systemOwnerProtected
      }
    }

    if (userHasRole(user, SUPER_ADMIN_ROLE) && !isSystemOwner(context.session)) {
      return {
        success: false,
        code: 'SUPER_ADMIN_PROTECTED',
        error: context.translations.messages.superAdminManagementRestricted
      }
    }

    if (role.name === SYSTEM_OWNER_ROLE) {
      return {
        success: false,
        code: 'SYSTEM_OWNER_ROLE_RESTRICTED',
        error: context.translations.messages.systemOwnerAssignmentRestricted
      }
    }

    if (role.name === SUPER_ADMIN_ROLE && !isSystemOwner(context.session)) {
      return { success: false, code: 'SUPER_ADMIN_REQUIRED', error: context.translations.messages.superAdminAssignment }
    }

    if (!hasStrictPermissionCeiling(context.session, role)) {
      await auditRoleAssignmentDenial(context, {
        operation: 'ROLE_REPLACEMENT',
        targetUserId: user.id,
        targetRoleId: role.id,
        targetRoleName: role.name,
        reason: 'PERMISSION_CEILING'
      })

      return {
        success: false,
        code: 'ROLE_PERMISSION_CEILING',
        error: context.translations.messages.rolePermissionCeiling
      }
    }

    const previousRoles = sortRoles(user.roles).map(currentRole => ({
      id: currentRole.id,
      name: currentRole.name,
      displayName: currentRole.display_name
    }))

    const targetAlreadyAssigned = previousRoles.length === 1 && previousRoles[0].id === role.id

    if (targetAlreadyAssigned) {
      const unchangedUser = await getNormalizedUser(user.id, context.session.user.id)

      return { success: true, data: unchangedUser, message: context.translations.messages.roleUnchanged }
    }

    if (previousRoles.length > 0 && payload?.confirmRoleReplacement !== true) {
      return {
        success: false,
        code: 'ROLE_REPLACEMENT_CONFIRMATION_REQUIRED',
        error: context.translations.messages.roleReplacementConfirmationRequired,
        data: {
          previousRoles,
          nextRole: { id: role.id, name: role.name }
        }
      }
    }

    const nextRoles = [{ id: role.id, name: role.name, displayName: role.display_name }]
    const previousRoleIds = previousRoles.map(currentRole => currentRole.id)
    const nextRoleIds = nextRoles.map(currentRole => currentRole.id)

    await prisma.$transaction([
      prisma.user.update({
        where: { id: user.id },
        data: {
          roles: { set: [{ id: role.id }] },
          ...(user.account_status === 'INACTIVE' ? { account_status: 'ACTIVE' } : {})
        }
      }),
      prisma.auditlog.create({
        data: {
          user_id: context.session.user.id,
          action: 'USER_ROLE_ASSIGNED',
          module: 'SETTINGS',
          details: {
            targetUserId: user.id,
            targetUserName: user.name,
            targetUserEmail: user.email,
            previousRoles,
            nextRoles,
            previousRoleIds,
            nextRoleIds,
            addedRoleIds: nextRoleIds.filter(roleId => !previousRoleIds.includes(roleId)),
            removedRoleIds: previousRoleIds.filter(roleId => !nextRoleIds.includes(roleId)),
            roleAssignmentMode: 'REPLACE_SINGLE_ROLE',
            previousStatus: user.account_status,
            accessRestored: user.account_status === 'INACTIVE'
          }
        }
      })
    ])

    const updatedUser = await getNormalizedUser(user.id, context.session.user.id)

    revalidateRolesPage()

    return { success: true, data: updatedUser, message: context.translations.messages.roleAssigned }
  } catch {
    return { success: false, code: 'USER_ROLE_UPDATE_FAILED', error: context.translations.messages.operationFailed }
  }
}

const getAccessRemovalTarget = async (userId, context) => {
  if (!userId) {
    return { error: { success: false, code: 'USER_NOT_FOUND', error: context.translations.messages.userNotFound } }
  }

  if (userId === context.session.user.id) {
    return { error: { success: false, code: 'SELF_PROTECTED', error: context.translations.messages.selfProtected } }
  }

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      name: true,
      email: true,
      account_status: true,
      emailVerified: true,
      password_hash: true,
      last_login_at: true,
      roles: { select: { name: true } },
      _count: { select: { accounts: true } }
    }
  })

  if (!user) {
    return { error: { success: false, code: 'USER_NOT_FOUND', error: context.translations.messages.userNotFound } }
  }

  if (userHasRole(user, SYSTEM_OWNER_ROLE)) {
    return {
      error: {
        success: false,
        code: 'SYSTEM_OWNER_PROTECTED',
        error: context.translations.messages.systemOwnerProtected
      }
    }
  }

  if (userHasRole(user, SUPER_ADMIN_ROLE) && !isSystemOwner(context.session)) {
    return {
      error: {
        success: false,
        code: 'SUPER_ADMIN_PROTECTED',
        error: context.translations.messages.superAdminManagementRestricted
      }
    }
  }

  return { user }
}

export const revokeUserInvitation = async payload => {
  const context = await getActionContext(payload, USER_REVOKE_PERMISSIONS)

  if (!context.authorized) return { success: false, code: context.code, error: context.error }

  const userId = typeof payload?.userId === 'string' ? payload.userId.trim() : ''

  try {
    const target = await getAccessRemovalTarget(userId, context)

    if (target.error) return target.error

    if (!isUnacceptedInvitation(target.user)) {
      return {
        success: false,
        code: 'INVITATION_NOT_PENDING',
        error: context.translations.messages.invitationNotPending
      }
    }

    await prisma.$transaction(async transaction => {
      await deleteUnacceptedInvitation(transaction, target.user)
      await transaction.auditlog.create({
        data: {
          user_id: context.session.user.id,
          action: 'USER_INVITATION_REVOKED',
          module: 'SETTINGS',
          details: {
            targetUserId: target.user.id,
            targetUserName: target.user.name,
            targetUserEmail: target.user.email,
            email: target.user.email
          }
        }
      })
    })

    revalidateRolesPage()

    return {
      success: true,
      data: { deletedUserId: target.user.id },
      message: context.translations.messages.invitationRevoked
    }
  } catch (error) {
    if (error?.message === 'INVITATION_NOT_PENDING') {
      return {
        success: false,
        code: 'INVITATION_NOT_PENDING',
        error: context.translations.messages.invitationNotPending
      }
    }

    return { success: false, code: 'INVITATION_REVOKE_FAILED', error: context.translations.messages.operationFailed }
  }
}

export const removeUserAccess = async payload => {
  const context = await getActionContext(payload, USER_REMOVE_ACCESS_PERMISSIONS)

  if (!context.authorized) return { success: false, code: context.code, error: context.error }

  const userId = typeof payload?.userId === 'string' ? payload.userId.trim() : ''

  try {
    const target = await getAccessRemovalTarget(userId, context)

    if (target.error) return target.error

    if (isUnacceptedInvitation(target.user)) {
      await prisma.$transaction(async transaction => {
        await deleteUnacceptedInvitation(transaction, target.user)
        await transaction.auditlog.create({
          data: {
            user_id: context.session.user.id,
            action: 'USER_INVITATION_REVOKED',
            module: 'SETTINGS',
            details: {
              targetUserId: target.user.id,
              targetUserName: target.user.name,
              targetUserEmail: target.user.email,
              email: target.user.email
            }
          }
        })
      })

      revalidateRolesPage()

      return {
        success: true,
        data: { deletedUserId: target.user.id },
        message: context.translations.messages.invitationRevoked
      }
    }

    await prisma.$transaction(async transaction => {
      await transaction.verificationToken.deleteMany({ where: { identifier: getInvitationIdentifier(target.user.id) } })
      await transaction.session.deleteMany({ where: { userId: target.user.id } })
      await transaction.useractivesession.updateMany({
        where: { user_id: target.user.id, revoked_at: null },
        data: { revoked_at: new Date(), revoked_reason: 'ACCESS_REMOVED' }
      })
      await transaction.user.update({
        where: { id: target.user.id },
        data: { account_status: 'INACTIVE', roles: { set: [] } }
      })
      await transaction.auditlog.create({
        data: {
          user_id: context.session.user.id,
          action: 'USER_ACCESS_REMOVED',
          module: 'SETTINGS',
          details: {
            targetUserId: target.user.id,
            targetUserName: target.user.name,
            targetUserEmail: target.user.email,
            email: target.user.email,
            previousStatus: target.user.account_status
          }
        }
      })
    })

    const updatedUser = await getNormalizedUser(target.user.id, context.session.user.id)

    revalidateRolesPage()

    return { success: true, data: updatedUser, message: context.translations.messages.userAccessRemoved }
  } catch (error) {
    if (error?.message === 'INVITATION_NOT_PENDING') {
      return {
        success: false,
        code: 'INVITATION_NOT_PENDING',
        error: context.translations.messages.invitationNotPending
      }
    }

    return { success: false, code: 'USER_ACCESS_REMOVE_FAILED', error: context.translations.messages.operationFailed }
  }
}

export const deleteUser = async payload => {
  const context = await getActionContext(payload, USER_DELETE_PERMISSIONS)

  if (!context.authorized) return { success: false, code: context.code, error: context.error }

  const userId = typeof payload?.userId === 'string' ? payload.userId.trim() : ''

  try {
    const target = await getAccessRemovalTarget(userId, context)

    if (target.error) return target.error

    if (target.user.account_status !== 'INACTIVE' || target.user.roles.length > 0) {
      return {
        success: false,
        code: 'USER_ACCESS_NOT_REMOVED',
        error: context.translations.messages.userAccessMustBeRemoved
      }
    }

    await prisma.$transaction(
      async transaction => {
        // Preserve operational, staff, and audit history while removing only
        // the deleted account reference. Some older production schemas retain
        // restrictive foreign keys even where the current schema uses SetNull.
        await transaction.auditlog.updateMany({ where: { user_id: target.user.id }, data: { user_id: null } })
        await transaction.hrmstaff.updateMany({ where: { user_id: target.user.id }, data: { user_id: null } })
        await transaction.hrmstaffleave.updateMany({
          where: { approved_by_user_id: target.user.id },
          data: { approved_by_user_id: null }
        })
        await transaction.user.updateMany({ where: { created_by_id: target.user.id }, data: { created_by_id: null } })
        await transaction.contract.updateMany({
          where: { created_by_user_id: target.user.id },
          data: { created_by_user_id: null }
        })
        await transaction.generalledgerentry.updateMany({
          where: { posted_by_user_id: target.user.id },
          data: { posted_by_user_id: null }
        })
        await transaction.generalledgerjournal.updateMany({
          where: { posted_by_user_id: target.user.id },
          data: { posted_by_user_id: null }
        })
        await transaction.loanrepayment.updateMany({
          where: { created_by_user_id: target.user.id },
          data: { created_by_user_id: null }
        })
        await transaction.financesalary.updateMany({
          where: { approved_by_user_id: target.user.id },
          data: { approved_by_user_id: null }
        })
        await transaction.inventorymovement.updateMany({
          where: { created_by_user_id: target.user.id },
          data: { created_by_user_id: null }
        })
        await transaction.assethandover.updateMany({
          where: { created_by_user_id: target.user.id },
          data: { created_by_user_id: null }
        })
        await transaction.assethandoverreturn.updateMany({
          where: { returned_by_user_id: target.user.id },
          data: { returned_by_user_id: null }
        })
        await transaction.projectcommission.updateMany({
          where: { approved_by_user_id: target.user.id },
          data: { approved_by_user_id: null }
        })
        await transaction.projectcommission.updateMany({
          where: { created_by_user_id: target.user.id },
          data: { created_by_user_id: null }
        })
        await transaction.tasktimesheet.updateMany({
          where: { created_by_user_id: target.user.id },
          data: { created_by_user_id: null }
        })
        await transaction.tasktimesheet.updateMany({
          where: { reversed_by_user_id: target.user.id },
          data: { reversed_by_user_id: null }
        })
        await transaction.taskattachment.updateMany({
          where: { created_by_user_id: target.user.id },
          data: { created_by_user_id: null }
        })
        await transaction.verificationToken.deleteMany({
          where: { identifier: getInvitationIdentifier(target.user.id) }
        })
        await transaction.session.deleteMany({ where: { userId: target.user.id } })
        await transaction.useractivesession.deleteMany({ where: { user_id: target.user.id } })
        await transaction.user.delete({ where: { id: target.user.id } })
        await transaction.auditlog.create({
          data: {
            user_id: context.session.user.id,
            action: 'USER_DELETED',
            module: 'SETTINGS',
            details: {
              targetUserId: target.user.id,
              targetUserName: target.user.name,
              targetUserEmail: target.user.email
            }
          }
        })
      },
      { maxWait: 10_000, timeout: 30_000 }
    )

    revalidateRolesPage()

    return {
      success: true,
      data: { deletedUserId: target.user.id },
      message: context.translations.messages.userDeleted
    }
  } catch (error) {
    console.error('User deletion failed.', {
      userId,
      code: error?.code,
      message: error instanceof Error ? error.message : String(error)
    })

    return { success: false, code: 'USER_DELETE_FAILED', error: context.translations.messages.operationFailed }
  }
}
