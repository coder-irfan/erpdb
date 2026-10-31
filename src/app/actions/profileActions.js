'use server'

import { createHash, randomBytes } from 'node:crypto'

import { revalidatePath } from 'next/cache'

import bcrypt from 'bcrypt'
import QRCode from 'qrcode'
import { safeParse } from 'valibot'

import { i18n } from '@/configs/i18n'
import { authorizeAction } from '@/libs/actionAuthorization'
import { sendEmailChangeNoticeEmail, sendEmailChangeVerificationEmail } from '@/libs/mailer'
import { prisma } from '@/libs/prisma'
import { getDictionary } from '@/utils/getDictionary'
import {
  createChangePasswordSchema,
  createEmailChangeSchema,
  createMfaCodeSchema,
  createProfileAccountSchema,
  createProfilePreferencesSchema
} from '@/utils/validation/profileSchemas'
import { getPasswordPolicyError } from '@/libs/security/passwordPolicy'
import {
  createOtpAuthUri,
  createRecoveryCodes,
  createTotpSecret,
  decryptProfileSecret,
  encryptProfileSecret,
  hashRecoveryCode,
  verifyTotpCode
} from '@/libs/security/profileSecurity'

const SAFE_PROFILE_IMAGE = /^\/(?:api\/)?uploads\/profiles\/[a-zA-Z0-9_-]+\.(?:avif|bmp|gif|jpe?g|png|svg|webp)$/
const EMAIL_CHANGE_PREFIX = 'email-change:'
const EMAIL_CHANGE_EXPIRATION_MS = 30 * 60 * 1000
const hashToken = token => createHash('sha256').update(token).digest('hex')
const normalizeLocale = locale => (i18n.locales.includes(locale) ? locale : i18n.defaultLocale)
const revalidate = () => revalidatePath('/[lang]/settings/profile', 'page')

const selectProfile = {
  id: true, name: true, email: true, emailVerified: true, pending_email: true, image: true,
  account_status: true, locale: true, last_login_at: true, created_at: true, updated_at: true,
  roles: { select: { id: true, name: true, display_name: true }, orderBy: { display_name: 'asc' } },
  created_by: { select: { id: true, name: true, email: true } },
  profile_security: { select: { mfa_enabled: true, recovery_code_hashes: true, email_notifications: true, in_app_notifications: true, approval_notifications: true, support_notifications: true } },
  active_sessions: { where: { revoked_at: null }, select: { id: true, issued_at: true, last_active_at: true, ip_address: true, user_agent: true }, orderBy: { last_active_at: 'desc' } },
  staff: { select: { id: true, first_name: true, last_name: true, father_name: true, phone: true, email: true, profile_image: true, address: true, educations: true, tazkira_no: true, position: true, join_date: true, contract_period: true, status: true } },
  audit_logs: { select: { id: true, action: true, module: true, details: true, created_at: true }, orderBy: { created_at: 'desc' }, take: 5 }
}

const contextFor = async payload => {
  const locale = normalizeLocale(payload?.requestLocale || payload?.locale)
  const translations = (await getDictionary(locale)).profile
  const authorization = await authorizeAction([])

  if (!authorization.authorized) return { authorized: false, code: authorization.code, error: authorization.code === 'SESSION_REVOKED' ? translations.messages.sessionEnded : translations.messages.unauthenticated, translations, locale }

  return { authorized: true, session: authorization.session, translations, locale }
}

const normalize = (user, session) => {
  const security = user.profile_security || {}
  const currentSessionId = session?.user?.sessionId
  const recoveryCodes = Array.isArray(security.recovery_code_hashes) ? security.recovery_code_hashes : []

  return {
    id: user.id, name: user.name, email: user.email, emailVerifiedAt: user.emailVerified?.toISOString() || null,
    pendingEmail: user.pending_email, image: user.staff?.profile_image || user.image || null, status: user.account_status, locale: user.locale,
    roles: user.roles.map(role => ({ id: role.id, name: role.name, displayName: role.display_name })),
    createdBy: user.created_by ? { id: user.created_by.id, name: user.created_by.name, email: user.created_by.email } : null,
    staff: user.staff ? { id: user.staff.id, name: `${user.staff.first_name} ${user.staff.last_name}`.trim(), fatherName: user.staff.father_name, phone: user.staff.phone, email: user.staff.email, profileImage: user.staff.profile_image, address: user.staff.address, educations: user.staff.educations, tazkiraNumber: user.staff.tazkira_no, position: user.staff.position, joinDate: user.staff.join_date?.toISOString() || null, contractPeriod: user.staff.contract_period, status: user.staff.status } : null,
    preferences: { emailNotifications: security.email_notifications ?? true, inAppNotifications: security.in_app_notifications ?? true, approvalNotifications: security.approval_notifications ?? true, supportNotifications: security.support_notifications ?? true },
    mfa: { enabled: security.mfa_enabled === true, recoveryCodesRemaining: recoveryCodes.length },
    activeSessions: user.active_sessions.map(item => ({ id: item.id, issuedAt: item.issued_at.toISOString(), lastActiveAt: item.last_active_at.toISOString(), ipAddress: item.ip_address, userAgent: item.user_agent, isCurrent: item.id === currentSessionId })),
    recentActivity: user.audit_logs.map(item => ({ id: item.id, action: item.action, module: item.module, entityLabel: item.details?.entityLabel || item.details?.name || item.details?.title || null, createdAt: item.created_at.toISOString() })),
    lastLoginAt: user.last_login_at?.toISOString() || null, isCurrentSessionActive: session?.user?.accountStatus === 'ACTIVE', currentSessionStartedAt: session?.user?.currentSessionStartedAt || null, previousLoginAt: session?.user?.previousLoginAt || null, createdAt: user.created_at.toISOString(), updatedAt: user.updated_at.toISOString()
  }
}

const findProfile = userId => prisma.user.findUnique({ where: { id: userId }, select: selectProfile })
const passwordPolicyMessage = (translations, code) => translations.validation[code === 'PASSWORD_BREACHED' ? 'passwordBreached' : code === 'PASSWORD_TOO_COMMON' ? 'passwordTooCommon' : 'passwordMinLength']
const currentSessionId = context => context.session.user.sessionId || null

export const getCurrentUserProfile = async (payload = {}) => {
  const context = await contextFor(payload)

  if (!context.authorized) return { success: false, code: context.code, error: context.error }

  try {
    const user = await findProfile(context.session.user.id)


return user ? { success: true, data: normalize(user, context.session) } : { success: false, code: 'PROFILE_NOT_FOUND', error: context.translations.messages.profileNotFound }
  } catch {
    return { success: false, code: 'PROFILE_LOAD_FAILED', error: context.translations.messages.loadFailed }
  }
}

export const updateCurrentUserProfile = async payload => {
  const context = await contextFor(payload)

  if (!context.authorized) return { success: false, code: context.code, error: context.error }
  const validation = safeParse(createProfileAccountSchema(context.translations.validation), { name: payload?.name, locale: payload?.locale || context.session.user.locale || i18n.defaultLocale, image: payload?.image || null })

  if (!validation.success) return { success: false, code: 'VALIDATION_ERROR', error: validation.issues[0]?.message || context.translations.validation.invalidSubmission }

  try {
    const existing = await prisma.user.findUnique({
      where: { id: context.session.user.id },
      select: { id: true, name: true, image: true, locale: true, staff: { select: { id: true, profile_image: true } } }
    })

    if (!existing) return { success: false, code: 'PROFILE_NOT_FOUND', error: context.translations.messages.profileNotFound }
    if (validation.output.image && validation.output.image !== existing.image && !SAFE_PROFILE_IMAGE.test(validation.output.image)) return { success: false, code: 'INVALID_IMAGE', error: context.translations.validation.imageInvalid }

    const after = { name: validation.output.name, image: validation.output.image, locale: validation.output.locale }

    await prisma.$transaction([
      prisma.user.update({ where: { id: existing.id }, data: after }),
      ...(existing.staff
        ? [prisma.hrmstaff.update({ where: { id: existing.staff.id }, data: { profile_image: validation.output.image } })]
        : []),
      prisma.auditlog.create({ data: { user_id: existing.id, action: 'PROFILE_UPDATED', module: 'AUTH', details: { entityType: 'USER', entityId: existing.id, before: { name: existing.name, image: existing.image, locale: existing.locale }, after } } })
    ])
    const profile = await findProfile(existing.id)

    revalidate()

return { success: true, data: normalize(profile, context.session), message: context.translations.messages.profileUpdated }
  } catch {
    return { success: false, code: 'PROFILE_UPDATE_FAILED', error: context.translations.messages.updateFailed }
  }
}

export const requestEmailChange = async payload => {
  const context = await contextFor(payload)

  if (!context.authorized) return { success: false, code: context.code, error: context.error }
  const validation = safeParse(createEmailChangeSchema(context.translations.validation), { email: payload?.email, currentPassword: payload?.currentPassword })

  if (!validation.success) return { success: false, code: 'VALIDATION_ERROR', error: validation.issues[0]?.message || context.translations.validation.invalidSubmission }

  try {
    const user = await prisma.user.findUnique({ where: { id: context.session.user.id }, select: { id: true, name: true, email: true, password_hash: true } })

    if (!user?.email || !user.password_hash) return { success: false, code: 'EMAIL_CHANGE_UNAVAILABLE', error: context.translations.messages.emailChangeUnavailable }
    if (!(await bcrypt.compare(validation.output.currentPassword, user.password_hash))) return { success: false, code: 'INVALID_CURRENT_PASSWORD', error: context.translations.messages.invalidPassword }
    if (validation.output.email === user.email) return { success: false, code: 'EMAIL_UNCHANGED', error: context.translations.messages.emailUnchanged }

    const rawToken = randomBytes(32).toString('hex')
    const identifier = `${EMAIL_CHANGE_PREFIX}${user.id}:${validation.output.email}`
    const expires = new Date(Date.now() + EMAIL_CHANGE_EXPIRATION_MS)

    await prisma.$transaction([
      prisma.verificationToken.deleteMany({ where: { identifier: { startsWith: `${EMAIL_CHANGE_PREFIX}${user.id}:` } } }),
      prisma.user.update({ where: { id: user.id }, data: { pending_email: validation.output.email } }),
      prisma.verificationToken.create({ data: { identifier, token: hashToken(rawToken), expires } }),
      prisma.auditlog.create({ data: { user_id: user.id, action: 'EMAIL_CHANGE_REQUESTED', module: 'AUTH', details: { entityType: 'USER', entityId: user.id, before: { email: user.email }, after: { pendingEmail: validation.output.email }, expiresAt: expires.toISOString() } } })
    ])

    try {
      await sendEmailChangeVerificationEmail(validation.output.email, rawToken, context.locale, user.name)
    } catch {
      await prisma.$transaction([
        prisma.verificationToken.deleteMany({ where: { identifier, token: hashToken(rawToken) } }),
        prisma.user.updateMany({ where: { id: user.id, pending_email: validation.output.email }, data: { pending_email: null } })
      ])

return { success: false, code: 'EMAIL_DELIVERY_FAILED', error: context.translations.messages.emailDeliveryFailed }
    }

    revalidate()

return { success: true, message: context.translations.messages.emailChangeRequested }
  } catch (error) {
    if (error?.code === 'P2002') return { success: false, code: 'EMAIL_EXISTS', error: context.translations.messages.emailExists }

return { success: false, code: 'EMAIL_CHANGE_FAILED', error: context.translations.messages.emailChangeFailed }
  }
}

export const confirmEmailChange = async payload => {
  const locale = normalizeLocale(payload?.locale)
  const translations = (await getDictionary(locale)).profile
  const rawToken = typeof payload?.token === 'string' ? payload.token.trim() : ''

  if (!/^[a-f\d]{64}$/i.test(rawToken)) return { success: false, code: 'INVALID_EMAIL_TOKEN', error: translations.messages.emailChangeInvalid }

  try {
    const stored = await prisma.verificationToken.findUnique({ where: { token: hashToken(rawToken) } })
    const encoded = stored?.identifier?.startsWith(EMAIL_CHANGE_PREFIX) ? stored.identifier.slice(EMAIL_CHANGE_PREFIX.length) : ''
    const separator = encoded.indexOf(':')
    const userId = separator > 0 ? encoded.slice(0, separator) : null
    const nextEmail = separator > 0 ? encoded.slice(separator + 1) : null
    const now = new Date()

    if (!stored || !userId || !nextEmail || stored.expires <= now) return { success: false, code: 'INVALID_EMAIL_TOKEN', error: translations.messages.emailChangeInvalid }

    const user = await prisma.user.findUnique({ where: { id: userId }, select: { id: true, name: true, email: true, pending_email: true } })

    if (!user || user.pending_email !== nextEmail) return { success: false, code: 'INVALID_EMAIL_TOKEN', error: translations.messages.emailChangeInvalid }

    const updated = await prisma.$transaction(async transaction => {
      const consumed = await transaction.verificationToken.deleteMany({ where: { identifier: stored.identifier, token: stored.token, expires: { gt: now } } })

      if (consumed.count !== 1) return false
      await transaction.user.update({ where: { id: user.id }, data: { email: nextEmail, emailVerified: now, pending_email: null, session_version: { increment: 1 } } })
      await transaction.useractivesession.updateMany({ where: { user_id: user.id, revoked_at: null }, data: { revoked_at: now, revoked_reason: 'EMAIL_CHANGED' } })
      await transaction.auditlog.create({ data: { user_id: user.id, action: 'EMAIL_CHANGED', module: 'AUTH', details: { entityType: 'USER', entityId: user.id, before: { email: user.email }, after: { email: nextEmail } } } })

return true
    })

    if (!updated) return { success: false, code: 'INVALID_EMAIL_TOKEN', error: translations.messages.emailChangeInvalid }
    sendEmailChangeNoticeEmail(user.email, nextEmail, locale, user.name).catch(() => undefined)

return { success: true, message: translations.messages.emailChangeConfirmed }
  } catch (error) {
    if (error?.code === 'P2002') return { success: false, code: 'EMAIL_EXISTS', error: translations.messages.emailExists }

return { success: false, code: 'EMAIL_CHANGE_FAILED', error: translations.messages.emailChangeFailed }
  }
}

export const changeCurrentUserPassword = async payload => {
  const context = await contextFor(payload)

  if (!context.authorized) return { success: false, code: context.code, error: context.error }
  const validation = safeParse(createChangePasswordSchema(context.translations.validation), { currentPassword: payload?.currentPassword, newPassword: payload?.newPassword, confirmPassword: payload?.confirmPassword })

  if (!validation.success) return { success: false, code: 'VALIDATION_ERROR', error: validation.issues[0]?.message || context.translations.validation.invalidSubmission }

  const policyError = await getPasswordPolicyError(validation.output.newPassword)

  if (policyError) return { success: false, code: policyError, error: passwordPolicyMessage(context.translations, policyError) }

  try {
    const user = await prisma.user.findUnique({ where: { id: context.session.user.id }, select: { id: true, password_hash: true } })

    if (!user?.password_hash) return { success: false, code: 'PASSWORD_UNAVAILABLE', error: context.translations.messages.passwordUnavailable }
    if (!(await bcrypt.compare(validation.output.currentPassword, user.password_hash))) return { success: false, code: 'INVALID_CURRENT_PASSWORD', error: context.translations.messages.invalidPassword }

    const now = new Date()
    const currentId = currentSessionId(context)
    const sessionWhere = { user_id: user.id, revoked_at: null, ...(currentId ? { id: { not: currentId } } : {}) }

    const result = await prisma.$transaction([
      prisma.user.update({ where: { id: user.id }, data: { password_hash: await bcrypt.hash(validation.output.newPassword, 12) } }),
      prisma.useractivesession.updateMany({ where: sessionWhere, data: { revoked_at: now, revoked_reason: 'PASSWORD_CHANGED' } }),
      prisma.auditlog.create({ data: { user_id: user.id, action: 'PASSWORD_CHANGED', module: 'AUTH', details: { entityType: 'USER', entityId: user.id, before: { password: 'set' }, after: { password: 'set' }, revokedOtherSessions: true } } })
    ])

    revalidate()

return { success: true, revokedSessions: result[1].count, message: context.translations.messages.passwordChanged }
  } catch {
    return { success: false, code: 'PASSWORD_CHANGE_FAILED', error: context.translations.messages.passwordChangeFailed }
  }
}

const verifyCurrentPassword = async (userId, password) => {
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { password_hash: true } })


return Boolean(user?.password_hash && (await bcrypt.compare(password || '', user.password_hash)))
}

export const beginMfaEnrollment = async payload => {
  const context = await contextFor(payload)

  if (!context.authorized) return { success: false, code: context.code, error: context.error }
  if (!(await verifyCurrentPassword(context.session.user.id, payload?.currentPassword))) return { success: false, code: 'INVALID_CURRENT_PASSWORD', error: context.translations.messages.invalidPassword }

  try {
    const secret = createTotpSecret()

    await prisma.$transaction([
      prisma.profilesecurity.upsert({ where: { user_id: context.session.user.id }, create: { user_id: context.session.user.id, mfa_pending_secret_encrypted: encryptProfileSecret(secret) }, update: { mfa_pending_secret_encrypted: encryptProfileSecret(secret) } }),
      prisma.auditlog.create({ data: { user_id: context.session.user.id, action: 'MFA_ENROLLMENT_STARTED', module: 'AUTH', details: { entityType: 'USER', entityId: context.session.user.id } } })
    ])
    const user = await prisma.user.findUnique({ where: { id: context.session.user.id }, select: { email: true } })
    const uri = createOtpAuthUri({ secret, email: user?.email })


return { success: true, data: { secret, uri, qrCode: await QRCode.toDataURL(uri, { width: 208, margin: 1 }) } }
  } catch {
    return { success: false, code: 'MFA_START_FAILED', error: context.translations.messages.mfaStartFailed }
  }
}

export const confirmMfaEnrollment = async payload => {
  const context = await contextFor(payload)

  if (!context.authorized) return { success: false, code: context.code, error: context.error }
  const validation = safeParse(createMfaCodeSchema(context.translations.validation), { code: payload?.code })

  if (!validation.success) return { success: false, code: 'VALIDATION_ERROR', error: validation.issues[0]?.message || context.translations.validation.mfaCodeInvalid }

  try {
    const security = await prisma.profilesecurity.findUnique({ where: { user_id: context.session.user.id }, select: { mfa_pending_secret_encrypted: true } })
    const secret = decryptProfileSecret(security?.mfa_pending_secret_encrypted)

    if (!verifyTotpCode(secret, validation.output.code)) return { success: false, code: 'INVALID_MFA_CODE', error: context.translations.messages.mfaCodeInvalid }

    const recoveryCodes = createRecoveryCodes()

    await prisma.$transaction([
      prisma.profilesecurity.update({ where: { user_id: context.session.user.id }, data: { mfa_enabled: true, mfa_secret_encrypted: encryptProfileSecret(secret), mfa_pending_secret_encrypted: null, recovery_code_hashes: recoveryCodes.map(hashRecoveryCode) } }),
      prisma.auditlog.create({ data: { user_id: context.session.user.id, action: 'MFA_ENABLED', module: 'AUTH', details: { entityType: 'USER', entityId: context.session.user.id, recoveryCodesGenerated: recoveryCodes.length } } })
    ])
    revalidate()

return { success: true, data: { recoveryCodes }, message: context.translations.messages.mfaEnabled }
  } catch {
    return { success: false, code: 'MFA_CONFIRM_FAILED', error: context.translations.messages.mfaConfirmFailed }
  }
}

export const disableMfa = async payload => {
  const context = await contextFor(payload)

  if (!context.authorized) return { success: false, code: context.code, error: context.error }
  const validation = safeParse(createMfaCodeSchema(context.translations.validation), { code: payload?.code })

  if (!validation.success) return { success: false, code: 'VALIDATION_ERROR', error: validation.issues[0]?.message || context.translations.validation.mfaCodeInvalid }
  if (!(await verifyCurrentPassword(context.session.user.id, payload?.currentPassword))) return { success: false, code: 'INVALID_CURRENT_PASSWORD', error: context.translations.messages.invalidPassword }

  try {
    const security = await prisma.profilesecurity.findUnique({ where: { user_id: context.session.user.id }, select: { mfa_secret_encrypted: true } })

    if (!security?.mfa_secret_encrypted || !verifyTotpCode(decryptProfileSecret(security.mfa_secret_encrypted), validation.output.code)) return { success: false, code: 'INVALID_MFA_CODE', error: context.translations.messages.mfaCodeInvalid }
    await prisma.$transaction([
      prisma.profilesecurity.update({ where: { user_id: context.session.user.id }, data: { mfa_enabled: false, mfa_secret_encrypted: null, mfa_pending_secret_encrypted: null, recovery_code_hashes: [] } }),
      prisma.auditlog.create({ data: { user_id: context.session.user.id, action: 'MFA_DISABLED', module: 'AUTH', details: { entityType: 'USER', entityId: context.session.user.id } } })
    ])
    revalidate()

return { success: true, message: context.translations.messages.mfaDisabled }
  } catch {
    return { success: false, code: 'MFA_DISABLE_FAILED', error: context.translations.messages.mfaDisableFailed }
  }
}

export const updateProfilePreferences = async payload => {
  const context = await contextFor(payload)

  if (!context.authorized) return { success: false, code: context.code, error: context.error }
  const validation = safeParse(createProfilePreferencesSchema(context.translations.validation), payload)

  if (!validation.success) return { success: false, code: 'VALIDATION_ERROR', error: context.translations.validation.invalidSubmission }

  try {
    const before = await prisma.profilesecurity.findUnique({ where: { user_id: context.session.user.id } })
    const after = { email_notifications: validation.output.emailNotifications, in_app_notifications: validation.output.inAppNotifications, approval_notifications: validation.output.approvalNotifications, support_notifications: validation.output.supportNotifications }

    await prisma.$transaction([
      prisma.profilesecurity.upsert({ where: { user_id: context.session.user.id }, create: { user_id: context.session.user.id, ...after }, update: after }),
      prisma.auditlog.create({ data: { user_id: context.session.user.id, action: 'PROFILE_NOTIFICATION_PREFERENCES_UPDATED', module: 'AUTH', details: { entityType: 'USER', entityId: context.session.user.id, before: before ? { emailNotifications: before.email_notifications, inAppNotifications: before.in_app_notifications, approvalNotifications: before.approval_notifications, supportNotifications: before.support_notifications } : null, after: validation.output } } })
    ])
    const profile = await findProfile(context.session.user.id)

    revalidate()

return { success: true, data: normalize(profile, context.session), message: context.translations.messages.preferencesUpdated }
  } catch {
    return { success: false, code: 'PREFERENCES_UPDATE_FAILED', error: context.translations.messages.preferencesUpdateFailed }
  }
}

export const revokeProfileSession = async payload => {
  const context = await contextFor(payload)

  if (!context.authorized) return { success: false, code: context.code, error: context.error }
  const sessionId = typeof payload?.sessionId === 'string' ? payload.sessionId : ''

  if (!sessionId) return { success: false, code: 'SESSION_NOT_FOUND', error: context.translations.messages.sessionNotFound }

  const revoked = await prisma.$transaction(async transaction => {
    const session = await transaction.useractivesession.findFirst({ where: { id: sessionId, user_id: context.session.user.id, revoked_at: null }, select: { id: true } })

    if (!session) return false
    await transaction.useractivesession.update({ where: { id: session.id }, data: { revoked_at: new Date(), revoked_reason: 'USER_REVOKED' } })
    await transaction.auditlog.create({ data: { user_id: context.session.user.id, action: 'PROFILE_SESSION_REVOKED', module: 'AUTH', details: { entityType: 'USER_ACTIVE_SESSION', entityId: session.id } } })

return true
  })

  if (!revoked) return { success: false, code: 'SESSION_NOT_FOUND', error: context.translations.messages.sessionNotFound }
  revalidate()

return { success: true, currentSessionRevoked: sessionId === currentSessionId(context), message: context.translations.messages.sessionRevoked }
}

export const revokeOtherProfileSessions = async payload => {
  const context = await contextFor(payload)

  if (!context.authorized) return { success: false, code: context.code, error: context.error }
  const id = currentSessionId(context)
  const where = { user_id: context.session.user.id, revoked_at: null, ...(id ? { id: { not: id } } : {}) }

  const results = await prisma.$transaction([
    prisma.useractivesession.updateMany({ where, data: { revoked_at: new Date(), revoked_reason: 'USER_REVOKED_OTHER_SESSIONS' } }),
    prisma.auditlog.create({ data: { user_id: context.session.user.id, action: 'PROFILE_OTHER_SESSIONS_REVOKED', module: 'AUTH', details: { entityType: 'USER', entityId: context.session.user.id } } })
  ])

  revalidate()

return { success: true, revokedSessions: results[0].count, message: context.translations.messages.otherSessionsRevoked }
}
