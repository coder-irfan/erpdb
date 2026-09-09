import 'server-only'

import { prisma } from '@/libs/prisma'
import { hasPermission } from '@/utils/rbac'

export const authorizeStatusChange = async ({
  session,
  currentStatus,
  requestedStatus,
  permission,
  action,
  module,
  details = {}
}) => {
  if (String(currentStatus ?? '') === String(requestedStatus ?? '')) return true
  if (hasPermission(session, permission)) return true

  try {
    await prisma.auditlog.create({
      data: {
        user_id: session.user.id,
        action,
        module,
        details: {
          ...details,
          currentStatus,
          requestedStatus,
          requiredPermission: permission,
          source: 'GENERIC_UPDATE'
        }
      }
    })
  } catch (error) {
    console.error('A denied status change could not be written to the audit log.', error)
  }

  return false
}
