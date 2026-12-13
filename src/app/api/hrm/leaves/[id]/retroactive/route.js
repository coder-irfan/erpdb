import { Prisma } from '@prisma/client'

import { authorizeAction } from '@/libs/actionAuthorization'
import {
  LEAVE_APPROVE_PERMISSIONS,
  assertLeavePayrollUnlocked,
  createLeaveAttendance,
  expirePendingLeaves,
  getCurrentStaff,
  hasOverlappingLeave,
  leaveSelect,
  normalizeLeave,
  validateLeaveEntitlement
} from '@/libs/hrmLeaves'
import { prisma } from '@/libs/prisma'
import { getDictionary } from '@/utils/getDictionary'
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
      authorization.code
    )
  }

  const correctionReason = typeof payload?.reason === 'string' ? payload.reason.trim() : ''

  if (!correctionReason || correctionReason.length > 2000) {
    return responseError(dictionary.leaveExpiry.reasonRequired, 400, 'RETROACTIVE_REASON_REQUIRED')
  }

  await expirePendingLeaves(prisma)

  const [currentStaff, existing, approvedStatus] = await Promise.all([
    getCurrentStaff(authorization.session.user.id),
    prisma.hrmstaffleave.findUnique({ where: { id }, select: leaveSelect }),
    prisma.option.findFirst({ where: { category: 'LEAVE_STATUS', value: 'APPROVED', is_active: true }, select: { id: true } })
  ])

  if (!existing) return responseError(dictionary.messages.notFound, 404, 'LEAVE_NOT_FOUND')

  if (!approvedStatus) return responseError(dictionary.messages.statusNotFound, 409, 'STATUS_NOT_CONFIGURED')

  if (existing.status.value !== 'EXPIRED') {
    return responseError(dictionary.leaveExpiry.onlyExpired, 409, 'RETROACTIVE_ONLY_FOR_EXPIRED')
  }

  if (currentStaff?.id === existing.staff_id) {
    return responseError(dictionary.messages.selfApprovalBlocked, 403, 'SELF_APPROVAL_BLOCKED')
  }

  try {
    const updated = await prisma.$transaction(
      async transaction => {
        await assertLeavePayrollUnlocked(transaction, {
          staffId: existing.staff_id,
          ranges: [{ startDate: existing.start_date, endDate: existing.end_date }]
        })

        const overlap = await hasOverlappingLeave(transaction, {
          staffId: existing.staff_id,
          startDate: existing.start_date,
          endDate: existing.end_date,
          durationType: existing.duration_type,
          halfDayShift: existing.half_day_shift,
          excludeId: id
        })

        if (overlap) {
          const error = new Error('OVERLAPPING_LEAVE')

          error.code = 'OVERLAPPING_LEAVE'
          throw error
        }

        const entitlement = await validateLeaveEntitlement(transaction, {
          staffId: existing.staff_id,
          leaveTypeId: existing.leave_type_id,
          startDate: existing.start_date,
          endDate: existing.end_date,
          excludeLeaveId: id,
          durationType: existing.duration_type
        })

        if (!entitlement.valid) {
          const error = new Error(entitlement.code)

          error.code = entitlement.code
          error.entitlement = entitlement
          throw error
        }

        const statusLock = await transaction.hrmstaffleave.updateMany({
          where: { id, status_id: existing.status_id },
          data: {
            status_id: approvedStatus.id,
            is_paid: existing.leave_type.leave_behavior !== 'UNPAID',
            approved_by_id: currentStaff?.id || null,
            approved_by_user_id: authorization.session.user.id
          }
        })

        if (statusLock.count !== 1) {
          const error = new Error('LEAVE_STATUS_CHANGED')

          error.code = 'LEAVE_STATUS_CHANGED'
          throw error
        }

        const leave = await transaction.hrmstaffleave.findUnique({ where: { id }, select: leaveSelect })

        await createLeaveAttendance(transaction, leave)
        await transaction.auditlog.create({
          data: {
            user_id: authorization.session.user.id,
            action: 'LEAVE_RETROACTIVE_CORRECTION',
            module: 'HRM',
            details: { leaveId: leave.id, staffId: leave.staff_id, reason: correctionReason }
          }
        })

        return leave
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable, maxWait: 5_000, timeout: 20_000 }
    )

    return Response.json({ success: true, data: normalizeLeave(updated), message: dictionary.leaveExpiry.corrected })
  } catch (error) {
    if (error?.code === 'OVERLAPPING_LEAVE') return responseError(dictionary.messages.overlappingLeave, 409, error.code)

    if (error?.code === 'LEAVE_BALANCE_EXCEEDED') {
      return responseError(
        dictionary.messages.leaveBalanceExceeded.replace('{days}', String(error.entitlement.balance.remaining)),
        409,
        error.code
      )
    }

    if (error?.code === 'ACTIVE_CONTRACT_REQUIRED') return responseError(dictionary.messages.activeContractRequired, 409, error.code)
    if (error?.code === 'PAYROLL_PERIOD_LOCKED') return responseError(error.message, 409, error.code)
    if (error?.code === 'LEAVE_STATUS_CHANGED') return responseError(dictionary.messages.statusChanged, 409, error.code)

    return responseError(dictionary.messages.operationFailed, 500, 'LEAVE_RETROACTIVE_CORRECTION_FAILED')
  }
}
