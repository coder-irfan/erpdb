import 'server-only'

import { headers } from 'next/headers'

const ENTITY_FIELDS = [
  ['entityId', null],
  ['contractId', 'CONTRACT'],
  ['invoiceId', 'INVOICE'],
  ['projectId', 'PROJECT'],
  ['taskId', 'TASK'],
  ['clientId', 'CRM_CLIENT'],
  ['leadId', 'CRM_LEAD'],
  ['visitorId', 'CRM_VISITOR'],
  ['expenseId', 'FINANCE_EXPENSE'],
  ['incomeId', 'FINANCE_INCOME'],
  ['salaryId', 'FINANCE_SALARY'],
  ['loanId', 'FINANCE_LOAN'],
  ['inventoryId', 'INVENTORY_ITEM'],
  ['movementId', 'INVENTORY_MOVEMENT'],
  ['leaveId', 'LEAVE_REQUEST'],
  ['staffId', 'STAFF_MEMBER'],
  ['roleId', 'ROLE'],
  ['targetUserId', 'USER'],
  ['userId', 'USER'],
  ['activityId', 'CRM_ACTIVITY'],
  ['subtaskId', 'TASK_SUBTASK'],
  ['commentId', 'TASK_COMMENT']
]

const trim = (value, maximum = 191) => {
  if (typeof value !== 'string') return null

  const normalized = value.trim()

  return normalized ? normalized.slice(0, maximum) : null
}

const detailObject = details => (details && typeof details === 'object' && !Array.isArray(details) ? details : {})

export const resolveAuditEntity = ({ details, module, entity_type: explicitType, entity_id: explicitId } = {}) => {
  const payload = detailObject(details)
  const explicitEntityId = trim(explicitId || payload.entityId)
  const explicitEntityType = trim(explicitType || payload.entityType, 64)

  if (explicitEntityId || explicitEntityType) {
    return {
      entity_type: explicitEntityType || null,
      entity_id: explicitEntityId || null
    }
  }

  for (const [field, defaultType] of ENTITY_FIELDS) {
    const value = trim(payload[field])

    if (!value) continue

    return {
      entity_type: defaultType === 'CONTRACT' && module === 'HRM' ? 'STAFF_CONTRACT' : defaultType || null,
      entity_id: value
    }
  }

  return { entity_type: null, entity_id: null }
}

export const getAuditRequestContext = async () => {
  try {
    const requestHeaders = await headers()
    const forwarded = requestHeaders.get('x-forwarded-for')
    const ipAddress = trim(forwarded?.split(',')[0] || requestHeaders.get('x-real-ip'))
    const userAgent = trim(requestHeaders.get('user-agent'), 65000)

    return {
      ...(ipAddress ? { ip_address: ipAddress } : {}),
      ...(userAgent ? { user_agent: userAgent } : {})
    }
  } catch {
    // Background jobs and maintenance scripts do not run inside an HTTP request.
    return {}
  }
}

export const enrichAuditData = async data => {
  const entity = resolveAuditEntity(data)
  const requestContext = await getAuditRequestContext()

  return {
    ...data,
    entity_type: data?.entity_type || entity.entity_type,
    entity_id: data?.entity_id || entity.entity_id,
    ip_address: data?.ip_address || requestContext.ip_address || null,
    user_agent: data?.user_agent || requestContext.user_agent || null
  }
}

export const auditLogQueryExtension = {
  name: 'append-only-audit-trail',
  query: {
    auditlog: {
      async create({ args, query }) {
        args.data = await enrichAuditData(args.data)

        return query(args)
      },
      async createMany({ args, query }) {
        const rows = Array.isArray(args.data) ? args.data : [args.data]

        args.data = await Promise.all(rows.map(enrichAuditData))

        return query(args)
      },
      async update() {
        throw new Error('Audit logs are append-only and cannot be updated.')
      },
      async updateMany() {
        throw new Error('Audit logs are append-only and cannot be updated.')
      },
      async delete() {
        throw new Error('Audit logs are append-only and cannot be deleted.')
      },
      async deleteMany() {
        throw new Error('Audit logs are append-only and cannot be deleted.')
      },
      async upsert() {
        throw new Error('Audit logs are append-only and cannot be modified.')
      }
    }
  }
}
