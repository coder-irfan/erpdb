import { Prisma } from '@prisma/client'

import { authorizeAction } from '@/libs/actionAuthorization'
import {
  LEAVE_APPROVE_PERMISSIONS,
  assertLeavePayrollUnlocked,
  leaveSelect,
  normalizeLeave,
  removeLeaveAttendance
} from '@/libs/hrmLeaves'
import { prisma } from '@/libs/prisma'
import { getDictionary } from '@/utils/getDictionary'
import { getKabulToday, parseLeaveDate } from '@/utils/leaveDates'
import { hasFullAdministrationRole } from '@/utils/rbac'

const localeFrom = value => (['en', 'fa', 'ps'].includes(value) ? value : 'en')
const responseError = (error, status, code) => Response.json({ success: false, error, code }, { status })

export async function POST(request, routeContext) {
  const { id } = await routeContext.params
  let payload

  try {
    payload = await request.json()
  } catch {
    return responseError('Invalid request body.', 400, 'INVALID_REQUEST')
  }

  const authorization = await authorizeAction(LEAVE_APPROVE_PERMISSIONS)
  const dictionary = (await getDictionary(localeFrom(payload?.locale))).hrmLeaves

  if (!authorization.authorized || !hasFullAdministrationRole(authorization.session)) {
    return responseError(
      authorization.code === 'UNAUTHENTICATED' ? dictionary.messages.unauthenticated : dictionary.messages.forbidden,
      authorization.code === 'UNAUTHENTICATED' ? 401 : 403,
      authorization.code === 'UNAUTHENTICATED' ? authorization.code : 'FORBIDDEN'
    )
  }

  const correctionReason = typeof payload?.reason === 'string' ? payload.reason.trim() : ''

  if (!correctionReason || correctionReason.length > 2000) {
    return responseError(dictionary.leaveCorrection.reasonRequired, 400, 'LEAVE_CORRECTION_REASON_REQUIRED')
  }

  const [existing, cancelledStatus] = await Promise.all([
    prisma.hrmstaffleave.findUnique({ where: { id }, select: leaveSelect }),
    prisma.option.findFirst({ where: { category: 'LEAVE_STATUS', value: 'CANCELLED', is_active: true }, select: { id: true } })
  ])

  if (!existing) return responseError(dictionary.messages.notFound, 404, 'LEAVE_NOT_FOUND')

  if (!cancelledStatus) return responseError(dictionary.messages.statusNotFound, 409, 'STATUS_NOT_CONFIGURED')

  if (existing.status.value !== 'APPROVED' || existing.start_date > parseLeaveDate(getKabulToday())) {
    return responseError(dictionary.leaveCorrection.notEligible, 409, 'LEAVE_CORRECTION_NOT_ALLOWED')
  }

  try {
    const updated = await prisma.$transaction(
      async transaction => {
        await assertLeavePayrollUnlocked(transaction, {
          staffId: existing.staff_id,
          ranges: [{ startDate: existing.start_date, endDate: existing.end_date }]
        })

        const statusLock = await transaction.hrmstaffleave.updateMany({
          where: { id, status_id: existing.status_id },
          data: { status_id: cancelledStatus.id }
        })

        if (statusLock.count !== 1) {
          const error = new Error('LEAVE_STATUS_CHANGED')

          error.code = 'LEAVE_STATUS_CHANGED'
          throw error
        }

        await removeLeaveAttendance(transaction, id)

        const leave = await transaction.hrmstaffleave.findUnique({ where: { id }, select: leaveSelect })

        await transaction.auditlog.create({
          data: {
            user_id: authorization.session.user.id,
            action: 'LEAVE_CORRECTED',
            module: 'HRM',
            details: { leaveId: leave.id, staffId: leave.staff_id, reason: correctionReason, correction: 'APPROVED_LEAVE_REVERSED' }
          }
        })

        return leave
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable, maxWait: 5_000, timeout: 20_000 }
    )

    return Response.json({ success: true, data: normalizeLeave(updated), message: dictionary.leaveCorrection.corrected })
  } catch (error) {
    if (error?.code === 'PAYROLL_PERIOD_LOCKED') return responseError(error.message, 409, error.code)
    if (error?.code === 'LEAVE_STATUS_CHANGED') return responseError(dictionary.messages.statusChanged, 409, error.code)

    return responseError(dictionary.messages.operationFailed, 500, 'LEAVE_CORRECTION_FAILED')
  }
}
