import { Prisma } from '@prisma/client'

import { authorizeAction } from '@/libs/actionAuthorization'
import { LEAVE_APPROVE_PERMISSIONS, assertLeavePayrollUnlocked, createLeaveAttendance, expirePendingLeaves, getCurrentStaff, hasOverlappingLeave, leaveSelect, normalizeLeave, removeLeaveAttendance, validateLeaveEntitlement } from '@/libs/hrmLeaves'
import { prisma } from '@/libs/prisma'
import { LEAVE_DECISIONS } from '@/schemas/hrm/leaves'
import { getDictionary } from '@/utils/getDictionary'

const localeFrom = value => (['en', 'fa', 'ps'].includes(value) ? value : 'en')
const responseError = (error, status, code) => Response.json({ success: false, error, code }, { status })

export async function PATCH(request, routeContext) {
  const { id } = await routeContext.params
  let payload

  try {
    payload = await request.json()
  } catch {
    return responseError('Invalid request body.', 400, 'INVALID_REQUEST')
  }

  const authorization = await authorizeAction(LEAVE_APPROVE_PERMISSIONS)
  const dictionary = (await getDictionary(localeFrom(payload?.locale))).hrmLeaves

  if (!authorization.authorized) {
    return responseError(
      authorization.code === 'UNAUTHENTICATED' ? dictionary.messages.unauthenticated : dictionary.messages.forbidden,
      authorization.code === 'UNAUTHENTICATED' ? 401 : 403,
      authorization.code
    )
  }

  if (!LEAVE_DECISIONS.includes(payload?.status)) return responseError(dictionary.validation.statusInvalid, 400, 'INVALID_STATUS')

  await expirePendingLeaves(prisma)

  const [status, currentStaff, existing] = await Promise.all([
    prisma.option.findFirst({ where: { category: 'LEAVE_STATUS', value: payload.status, is_active: true }, select: { id: true } }),
    getCurrentStaff(authorization.session.user.id),
    prisma.hrmstaffleave.findUnique({ where: { id }, select: leaveSelect })
  ])

  if (!status) return responseError(dictionary.messages.statusNotFound, 409, 'STATUS_NOT_CONFIGURED')
  if (!existing) return responseError(dictionary.messages.notFound, 404, 'LEAVE_NOT_FOUND')
  if (existing.status.value === 'EXPIRED') return responseError(dictionary.leaveExpiry.expired, 409, 'LEAVE_EXPIRED')
  if (existing.status.value !== 'PENDING') return responseError(dictionary.leaveCancellation.normalStatusChangeBlocked, 409, 'LEAVE_STATUS_CHANGE_NOT_ALLOWED')

  if (payload.status === 'APPROVED' && currentStaff?.id === existing.staff_id) {
    return responseError(dictionary.messages.selfApprovalBlocked, 403, 'SELF_APPROVAL_BLOCKED')
  }

  if (existing.status.value === payload.status) {
    return Response.json({
      success: true,
      data: normalizeLeave(existing),
      message: payload.status === 'APPROVED' ? dictionary.messages.approved : dictionary.messages.rejected
    })
  }

  try {
    const runStatusUpdate = () =>
      prisma.$transaction(
        async transaction => {
          const statusLock = await transaction.hrmstaffleave.updateMany({
            where: { id, status_id: existing.status_id },
            data: {
              status_id: status.id,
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

          await assertLeavePayrollUnlocked(transaction, {
            staffId: existing.staff_id,
            ranges: [{ startDate: existing.start_date, endDate: existing.end_date }]
          })

          if (payload.status === 'APPROVED') {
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
          }

          if (existing.status.value === 'APPROVED') await removeLeaveAttendance(transaction, id)

          const leave = await transaction.hrmstaffleave.findUnique({
            where: { id },
            select: leaveSelect
          })

          if (payload.status === 'APPROVED') await createLeaveAttendance(transaction, leave)

          await transaction.auditlog.create({ data: { user_id: authorization.session.user.id, action: `LEAVE_${payload.status}`, module: 'HRM', details: { leaveId: id, staffId: leave.staff_id, approvedByStaffId: currentStaff?.id || null } } })

          return leave
        },
        {
          isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
          maxWait: 5_000,
          timeout: 20_000
        })

    let updated

    for (let attempt = 0; attempt < 3; attempt += 1) {
      try {
        updated = await runStatusUpdate()
        break
      } catch (error) {
        if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2034' && attempt < 2) {
          continue
        }

        throw error
      }
    }

    return Response.json({ success: true, data: normalizeLeave(updated), message: payload.status === 'APPROVED' ? dictionary.messages.approved : dictionary.messages.rejected })
  } catch (error) {
    if (error?.code === 'OVERLAPPING_LEAVE') {
      return responseError(dictionary.messages.overlappingLeave, 409, 'OVERLAPPING_LEAVE')
    }

    if (error?.code === 'LEAVE_BALANCE_EXCEEDED') {
      return responseError(
        dictionary.messages.leaveBalanceExceeded.replace('{days}', String(error.entitlement.balance.remaining)),
        409,
        'LEAVE_BALANCE_EXCEEDED'
      )
    }

    if (error?.code === 'ACTIVE_CONTRACT_REQUIRED') {
      return responseError(dictionary.messages.activeContractRequired, 409, error.code)
    }

    if (error?.code === 'PAYROLL_PERIOD_LOCKED') {
      return responseError(error.message, 409, error.code)
    }

    if (error?.code === 'LEAVE_STATUS_CHANGED') {
      return responseError(dictionary.messages.statusChanged, 409, error.code)
    }

    console.error('Leave status update failed', { leaveId: id, status: payload.status, error })

    return responseError(dictionary.messages.operationFailed, 500, 'LEAVE_STATUS_UPDATE_FAILED')
  }
}
