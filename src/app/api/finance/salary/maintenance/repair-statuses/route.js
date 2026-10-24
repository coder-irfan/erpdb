import { Prisma } from '@prisma/client'

import { repairLegacyPayrollStatuses } from '@/actions/financeSalary'
import { authorizeAction } from '@/libs/actionAuthorization'
import { prisma } from '@/libs/prisma'

const REPAIR_PERMISSIONS = ['finance_salary:update']
const errorResponse = (error, status, code) => Response.json({ success: false, error, code }, { status })

export async function POST() {
  const authorization = await authorizeAction(REPAIR_PERMISSIONS)

  if (!authorization.authorized) {
    return errorResponse(authorization.error, authorization.code === 'FORBIDDEN' ? 403 : 401, authorization.code)
  }

  try {
    const updated = await prisma.$transaction(async transaction => {
      const repairedCount = await repairLegacyPayrollStatuses(transaction)

      await transaction.auditlog.create({
        data: {
          user_id: authorization.session.user.id,
          action: 'LEGACY_PAYROLL_STATUSES_REPAIRED',
          module: 'FINANCE',
          details: { updated: repairedCount, source: 'EXPLICIT_MAINTENANCE_ACTION' }
        }
      })

      return repairedCount
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable })

    return Response.json({ success: true, updated })
  } catch {
    return errorResponse('Legacy payroll statuses could not be repaired.', 500, 'PAYROLL_STATUS_REPAIR_FAILED')
  }
}
