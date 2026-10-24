'use server'

import { authorizeAction } from '@/libs/actionAuthorization'
import { prisma } from '@/libs/prisma'

const AUDIT_READ_PERMISSIONS = ['audit:read']
const PRIORITY_ORDER = { CRITICAL: 4, URGENT: 3, WARNING: 2, INFO: 1 }
const LOCALIZED_NOTIFICATION_LANGUAGES = new Set(['fa', 'ps'])

const categoryForModule = module => {
  if (module === 'CONTRACTS') return 'CONTRACT'
  if (module === 'HRM') return 'HRM'
  if (['FINANCE', 'INVENTORY'].includes(module)) return 'FINANCE'
  if (module === 'CRM') return 'CRM'

  return 'SYSTEM'
}

const serializeAuditLog = log => ({
  id: log.id,
  action: log.action,
  module: log.module,
  entityType: log.entity_type,
  entityId: log.entity_id,
  ipAddress: log.ip_address,
  userAgent: log.user_agent,
  category: categoryForModule(log.module),
  details: log.details && typeof log.details === 'object' ? log.details : {},
  actor: log.user?.name || log.user?.email || null,
  actorId: log.user_id,
  timestamp: log.created_at.toISOString()
})

const auditText = value => (typeof value === 'string' ? value.trim().slice(0, 191) : '')

const auditDate = (value, endOfDay = false) => {
  if (!value || typeof value !== 'string') return null

  const normalized = value.trim()

  if (!/^\d{4}-\d{2}-\d{2}$/.test(normalized)) return null

  // Audit users select civil dates in Afghanistan; convert those exact local boundaries
  // before comparing the UTC timestamp stored by MySQL.
  const result = new Date(`${normalized}T${endOfDay ? '23:59:59.999' : '00:00:00.000'}+04:30`)

  return Number.isNaN(result.getTime()) ? null : result
}

const normalizeAuditFilters = input => {
  const source = input && typeof input === 'object' ? input : {}
  const dateFrom = auditDate(source.dateFrom)
  const dateTo = auditDate(source.dateTo, true)

  return {
    search: auditText(source.search),
    module: auditText(source.module),
    action: auditText(source.action),
    actorId: auditText(source.actorId),
    entityId: auditText(source.entityId),
    dateFrom,
    dateTo
  }
}

const auditWhere = input => {
  const filters = normalizeAuditFilters(input)
  const and = []

  if (filters.search) {
    and.push({
      OR: [
        { action: { contains: filters.search } },
        { module: { contains: filters.search } },
        { entity_type: { contains: filters.search } },
        { entity_id: { contains: filters.search } },
        { user: { is: { OR: [{ name: { contains: filters.search } }, { email: { contains: filters.search } }] } } }
      ]
    })
  }

  if (filters.module) and.push({ module: filters.module })
  if (filters.action) and.push({ action: filters.action })
  if (filters.actorId) and.push({ user_id: filters.actorId })
  if (filters.entityId) and.push({ entity_id: { contains: filters.entityId } })

  if (filters.dateFrom || filters.dateTo) {
    and.push({
      created_at: {
        ...(filters.dateFrom ? { gte: filters.dateFrom } : {}),
        ...(filters.dateTo ? { lte: filters.dateTo } : {})
      }
    })
  }

  return and.length ? { AND: and } : {}
}

const localeKey = locale => (LOCALIZED_NOTIFICATION_LANGUAGES.has(locale) ? locale : 'en')

const suppressionScopeFor = notification => {
  if (notification.entity_type !== 'CONTRACT') return null

  const [prefix, contractId] = (notification.dedupe_key || '').split(':')

  return prefix === 'contract-expiry' && contractId ? `contract-expiry:${contractId}` : null
}

const serializeNotification = (notification, locale, userId) => {
  const language = localeKey(locale)
  const state = notification.user_states.find(item => item.user_id === userId)

  return {
    id: notification.id,
    category: notification.category,
    priority: notification.priority,
    title: notification[`title_${language}`],
    description: notification[`description_${language}`],
    actionUrl: notification.action_url,
    entityType: notification.entity_type,
    entityId: notification.entity_id,
    timestamp: notification.created_at.toISOString(),
    unread: !state?.read_at,
    dismissed: Boolean(state?.dismissed_at),
    suppressionScope: suppressionScopeFor(notification)
  }
}

const notificationScope = session => ({
  OR: [
    { target_user_id: session.user.id },
    { target_roles: { some: { role: { name: { in: session.user.roles || [] } } } } }
  ]
})

export const getNotificationFeed = async ({ limit = 30, locale = 'en' } = {}) => {
  const authorization = await authorizeAction()

  if (!authorization.authorized) return { success: false, code: authorization.code, error: authorization.error }

  try {
    const [notifications, suppressions] = await Promise.all([
      prisma.notification.findMany({
        where: {
          AND: [
            notificationScope(authorization.session),
            { OR: [{ expires_at: null }, { expires_at: { gt: new Date() } }] },
            {
              user_states: {
                none: { user_id: authorization.session.user.id, dismissed_at: { not: null } }
              }
            }
          ]
        },
        orderBy: [{ created_at: 'desc' }],
        take: Math.min(Math.max(Number(limit) || 30, 1), 100),
        include: { user_states: { where: { user_id: authorization.session.user.id } } }
      }),
      prisma.notificationsuppression.findMany({
        where: { user_id: authorization.session.user.id },
        select: { scope: true }
      })
    ])

    const suppressedScopes = new Set(suppressions.map(item => item.scope))

    const serialized = notifications
      .map(notification => serializeNotification(notification, locale, authorization.session.user.id))
      .filter(notification => !notification.suppressionScope || !suppressedScopes.has(notification.suppressionScope))
      .sort(
        (left, right) =>
          (PRIORITY_ORDER[right.priority] || 0) - (PRIORITY_ORDER[left.priority] || 0) ||
          new Date(right.timestamp) - new Date(left.timestamp)
      )

    return {
      success: true,
      data: {
        notifications: serialized,
        unreadCount: serialized.filter(item => item.unread).length
      }
    }
  } catch {
    return { success: false, code: 'NOTIFICATION_LOAD_FAILED', error: 'Notifications could not be loaded.' }
  }
}

const accessibleNotification = async (id, session) =>
  prisma.notification.findFirst({
    where: { id, ...notificationScope(session) },
    select: { id: true, dedupe_key: true, entity_type: true }
  })

export const markNotificationRead = async id => {
  const authorization = await authorizeAction()

  if (!authorization.authorized) return { success: false, code: authorization.code, error: authorization.error }
  if (!(await accessibleNotification(id, authorization.session)))
    return { success: false, code: 'NOT_FOUND', error: 'Notification not found.' }

  await prisma.notificationstate.upsert({
    where: { notification_id_user_id: { notification_id: id, user_id: authorization.session.user.id } },
    create: { notification_id: id, user_id: authorization.session.user.id, status: 'READ', read_at: new Date() },
    update: { status: 'READ', read_at: new Date(), dismissed_at: null }
  })

  return { success: true }
}

export const dismissNotification = async id => {
  const authorization = await authorizeAction()

  if (!authorization.authorized) return { success: false, code: authorization.code, error: authorization.error }
  if (!(await accessibleNotification(id, authorization.session)))
    return { success: false, code: 'NOT_FOUND', error: 'Notification not found.' }

  const now = new Date()

  await prisma.notificationstate.upsert({
    where: { notification_id_user_id: { notification_id: id, user_id: authorization.session.user.id } },
    create: {
      notification_id: id,
      user_id: authorization.session.user.id,
      status: 'DISMISSED',
      read_at: now,
      dismissed_at: now
    },
    update: { status: 'DISMISSED', read_at: now, dismissed_at: now }
  })

  return { success: true }
}

export const suppressNotification = async id => {
  const authorization = await authorizeAction()

  if (!authorization.authorized) return { success: false, code: authorization.code, error: authorization.error }

  const notification = await accessibleNotification(id, authorization.session)
  const scope = notification && suppressionScopeFor(notification)

  if (!scope) return { success: false, code: 'NOT_SUPPRESSIBLE', error: 'This notification cannot be suppressed.' }

  await prisma.notificationsuppression.upsert({
    where: { user_id_scope: { user_id: authorization.session.user.id, scope } },
    create: { user_id: authorization.session.user.id, scope },
    update: {}
  })

  return { success: true, data: { scope } }
}

export const markAllNotificationsRead = async () => {
  const authorization = await authorizeAction()

  if (!authorization.authorized) return { success: false, code: authorization.code, error: authorization.error }

  const notifications = await prisma.notification.findMany({
    where: notificationScope(authorization.session),
    select: { id: true }
  })

  const now = new Date()

  for (const notification of notifications) {
    await prisma.notificationstate.upsert({
      where: { notification_id_user_id: { notification_id: notification.id, user_id: authorization.session.user.id } },
      create: {
        notification_id: notification.id,
        user_id: authorization.session.user.id,
        status: 'READ',
        read_at: now
      },
      update: { status: 'READ', read_at: now }
    })
  }

  return { success: true }
}

export const dismissAllNotifications = async () => {
  const authorization = await authorizeAction()

  if (!authorization.authorized) return { success: false, code: authorization.code, error: authorization.error }

  const notifications = await prisma.notification.findMany({
    where: notificationScope(authorization.session),
    select: { id: true }
  })

  const now = new Date()

  for (const notification of notifications) {
    await prisma.notificationstate.upsert({
      where: { notification_id_user_id: { notification_id: notification.id, user_id: authorization.session.user.id } },
      create: {
        notification_id: notification.id,
        user_id: authorization.session.user.id,
        status: 'DISMISSED',
        read_at: now,
        dismissed_at: now
      },
      update: { status: 'DISMISSED', read_at: now, dismissed_at: now }
    })
  }

  return { success: true }
}

export const getAuditLogsPage = async ({ page = 1, limit = 10, filters = {}, ...legacyFilters } = {}) => {
  const authorization = await authorizeAction(AUDIT_READ_PERMISSIONS)

  if (!authorization.authorized) return { success: false, code: authorization.code, error: authorization.error }

  const normalizedPage = Math.max(Number.parseInt(page, 10) || 1, 1)
  const normalizedLimit = [10, 25, 50].includes(Number.parseInt(limit, 10)) ? Number.parseInt(limit, 10) : 10
  const where = auditWhere({ ...legacyFilters, ...filters })

  try {
    const [totalCount, logs] = await prisma.$transaction([
      prisma.auditlog.count({ where }),
      prisma.auditlog.findMany({
        where,
        orderBy: { created_at: 'desc' },
        skip: (normalizedPage - 1) * normalizedLimit,
        take: normalizedLimit,
        include: { user: { select: { name: true, email: true } } }
      })
    ])

    return {
      success: true,
      data: {
        logs: logs.map(serializeAuditLog),
        totalCount,
        page: normalizedPage,
        totalPages: Math.max(1, Math.ceil(totalCount / normalizedLimit))
      }
    }
  } catch {
    return { success: false, error: 'Audit logs could not be loaded.' }
  }
}

export const getAuditLogFilterOptions = async () => {
  const authorization = await authorizeAction(AUDIT_READ_PERMISSIONS)

  if (!authorization.authorized) return { success: false, code: authorization.code, error: authorization.error }

  try {
    const [modules, actions, actorRows] = await prisma.$transaction([
      prisma.auditlog.findMany({ distinct: ['module'], select: { module: true }, orderBy: { module: 'asc' } }),
      prisma.auditlog.findMany({ distinct: ['action'], select: { action: true }, orderBy: { action: 'asc' } }),
      prisma.auditlog.findMany({
        where: { user_id: { not: null } },
        distinct: ['user_id'],
        select: { user_id: true, user: { select: { name: true, email: true } } },
        orderBy: { created_at: 'desc' },
        take: 500
      })
    ])

    return {
      success: true,
      data: {
        modules: modules.map(item => item.module).filter(Boolean),
        actions: actions.map(item => item.action).filter(Boolean),
        actors: actorRows
          .filter(item => item.user_id && item.user)
          .map(item => ({ id: item.user_id, label: item.user.name || item.user.email || item.user_id }))
      }
    }
  } catch {
    return { success: false, error: 'Audit log filters could not be loaded.' }
  }
}

export const exportAuditLogs = async ({ filters = {}, limit = 5000 } = {}) => {
  const authorization = await authorizeAction(AUDIT_READ_PERMISSIONS)

  if (!authorization.authorized) return { success: false, code: authorization.code, error: authorization.error }

  const normalizedLimit = Math.min(Math.max(Number.parseInt(limit, 10) || 5000, 1), 5000)

  try {
    const logs = await prisma.auditlog.findMany({
      where: auditWhere(filters),
      orderBy: { created_at: 'desc' },
      take: normalizedLimit,
      include: { user: { select: { name: true, email: true } } }
    })

    return {
      success: true,
      data: {
        logs: logs.map(serializeAuditLog),
        exportedAt: new Date().toISOString(),
        truncated: logs.length === normalizedLimit
      }
    }
  } catch {
    return { success: false, error: 'Audit logs could not be exported.' }
  }
}
