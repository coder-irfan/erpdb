import { Prisma } from '@prisma/client'
import { safeParse } from 'valibot'

import { authorizeAction } from '@/libs/actionAuthorization'
import { activeStaffContractRelation } from '@/libs/hrmContractAccess'
import {
  LEAVE_DELETE_PERMISSIONS,
  LEAVE_APPROVE_PERMISSIONS,
  LEAVE_UPDATE_PERMISSIONS,
  assertLeavePayrollUnlocked,
  calculateLeaveWorkingDays,
  createLeaveAttendance,
  expirePendingLeaves,
  getCurrentStaff,
  getHolidayDateKeys,
  hasOverlappingLeave,
  leaveSelect,
  normalizeLeave,
  parseLeaveDate,
  removeLeaveAttendance,
  validateLeaveEntitlement
} from '@/libs/hrmLeaves'
import { prisma } from '@/libs/prisma'
import { createLeaveSchema } from '@/schemas/hrm/leaves'
import { getDictionary } from '@/utils/getDictionary'
import { getKabulToday } from '@/utils/leaveDates'
import { hasAnyPermission } from '@/utils/rbac'

const localeFrom = value => (['en', 'fa', 'ps'].includes(value) ? value : 'en')
const responseError = (error, status, code) => Response.json({ success: false, error, code }, { status })

export async function PUT(request, routeContext) {
  const { id } = await routeContext.params
  let payload

  try {
    payload = await request.json()
  } catch {
    return responseError('Invalid request body.', 400, 'INVALID_REQUEST')
  }

  const authorization = await authorizeAction(LEAVE_UPDATE_PERMISSIONS)
  const dictionary = (await getDictionary(localeFrom(payload?.locale))).hrmLeaves

  if (!authorization.authorized) return responseError(dictionary.messages.unauthenticated, 401, 'UNAUTHENTICATED')

  const currentStaff = await getCurrentStaff(authorization.session.user.id)
  const canManage = hasAnyPermission(authorization.session, LEAVE_APPROVE_PERMISSIONS)

  await expirePendingLeaves(prisma)

  const existing = await prisma.hrmstaffleave.findUnique({ where: { id }, select: leaveSelect })

  if (!existing) return responseError(dictionary.messages.notFound, 404, 'LEAVE_NOT_FOUND')

  if (existing.status.value === 'EXPIRED') return responseError(dictionary.leaveExpiry.expired, 409, 'LEAVE_EXPIRED')

  if (
    !canManage &&
    (!currentStaff ||
      existing.staff_id !== currentStaff.id ||
      existing.status.value !== 'PENDING' ||
      existing.start_date < parseLeaveDate(getKabulToday()))
  ) {
    if (currentStaff && existing.staff_id === currentStaff.id && existing.status.value === 'PENDING') {
      return responseError(dictionary.leaveExpiry.editLocked, 409, 'LEAVE_EDIT_LOCKED')
    }

    return responseError(dictionary.messages.forbidden, 403, 'FORBIDDEN')
  }

  const validation = safeParse(createLeaveSchema(dictionary.validation), {
    staff_id: canManage ? payload?.staff_id : existing.staff_id,
    leave_type_id: payload?.leave_type_id,
    start_date: payload?.start_date,
    end_date: payload?.end_date,
    total_days: payload?.total_days == null ? String(Number(existing.total_days)) : String(payload.total_days),
    duration_type: payload?.duration_type || existing.duration_type || 'FULL_DAY',
    half_day_shift: payload?.half_day_shift || existing.half_day_shift || '',
    status_id: payload?.status_id || '',
    reason: payload?.reason || ''
  })

  if (!validation.success) return responseError(validation.issues[0]?.message, 400, 'VALIDATION_ERROR')

  if (validation.output.duration_type === 'HALF_DAY' && !validation.output.half_day_shift) {
    return responseError('Select Morning or Afternoon for a half-day leave request.', 400, 'HALF_DAY_SHIFT_REQUIRED')
  }

  try {
    const startDate = parseLeaveDate(validation.output.start_date)

    const endDate =
      validation.output.duration_type === 'HALF_DAY'
        ? startDate
        : parseLeaveDate(validation.output.end_date)

    if (endDate < parseLeaveDate(getKabulToday())) {
      return responseError(dictionary.leaveExpiry.pastDateBlocked, 409, 'PAST_LEAVE_REQUIRES_CORRECTION')
    }

    const [staff, leaveType] = await Promise.all([
      prisma.hrmstaff.findFirst({
        where: {
          id: validation.output.staff_id,
          status: 'ACTIVE',
          contracts: activeStaffContractRelation({
            startDate,
            endDate
          })
        },
        select: { id: true }
      }),
      prisma.option.findFirst({ where: { id: validation.output.leave_type_id, category: 'LEAVE_TYPE', is_active: true }, select: { id: true, leave_behavior: true } })
    ])

    if (!staff) return responseError(dictionary.messages.staffNotFound, 404, 'STAFF_NOT_FOUND')
    if (!leaveType) return responseError(dictionary.messages.leaveTypeNotFound, 404, 'LEAVE_TYPE_NOT_FOUND')

    const isPaid = leaveType?.leave_behavior !== 'UNPAID'

    const holidays = await getHolidayDateKeys(prisma, startDate, endDate)
    const fullDayCount = calculateLeaveWorkingDays(startDate, endDate, holidays)
    const totalDays = validation.output.duration_type === 'HALF_DAY' && fullDayCount > 0 ? 0.5 : fullDayCount

    if (totalDays < 0.5) return responseError(dictionary.validation.dateRangeInvalid, 400, 'INVALID_DATE_RANGE')

    const updated = await prisma.$transaction(async transaction => {
      await assertLeavePayrollUnlocked(transaction, {
        staffId: existing.staff_id,
        ranges: [{ startDate: existing.start_date, endDate: existing.end_date }]
      })

      await assertLeavePayrollUnlocked(transaction, {
        staffId: validation.output.staff_id,
        ranges: [{ startDate, endDate }]
      })

      const overlap = await hasOverlappingLeave(transaction, {
        staffId: validation.output.staff_id,
        startDate,
        endDate,
        durationType: validation.output.duration_type,
        halfDayShift: validation.output.half_day_shift,
        excludeId: id
      })

      if (overlap) {
        const error = new Error('OVERLAPPING_LEAVE')

        error.code = 'OVERLAPPING_LEAVE'
        throw error
      }

      const entitlement = await validateLeaveEntitlement(transaction, {
        staffId: validation.output.staff_id,
        leaveTypeId: validation.output.leave_type_id,
        startDate,
        endDate,
        excludeLeaveId: id,
        durationType: validation.output.duration_type
      })

      if (!entitlement.valid) {
        const error = new Error(entitlement.code)

        error.code = entitlement.code
        error.entitlement = entitlement
        throw error
      }

      if (existing.status.value === 'APPROVED') {
        await removeLeaveAttendance(transaction, id)
      }

      const leave = await transaction.hrmstaffleave.update({
        where: { id },
        data: {
          staff_id: validation.output.staff_id,
          leave_type_id: validation.output.leave_type_id,
          start_date: startDate,
          end_date: endDate,
          total_days: new Prisma.Decimal(totalDays),
          duration_type: validation.output.duration_type,
          half_day_shift:
            validation.output.duration_type === 'HALF_DAY' ? validation.output.half_day_shift : null,
          is_paid: isPaid,
          reason: validation.output.reason || null
        },
        select: leaveSelect
      })

      if (existing.status.value === 'APPROVED') await createLeaveAttendance(transaction, leave)

      await transaction.auditlog.create({ data: { user_id: authorization.session.user.id, action: 'LEAVE_UPDATED', module: 'HRM', details: { leaveId: id, staffId: leave.staff_id, totalDays } } })

      return leave
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable })

    return Response.json({ success: true, data: normalizeLeave(updated), message: dictionary.messages.updated })
  } catch (error) {
    if (error?.code === 'OVERLAPPING_LEAVE') {
      return responseError(dictionary.messages.overlappingLeave, 409, 'OVERLAPPING_LEAVE')
    }

    if (error?.code === 'LEAVE_BALANCE_EXCEEDED') {
      return responseError(`Requested leave exceeds the remaining yearly balance (${error.entitlement.balance.remaining} days).`, 409, 'LEAVE_BALANCE_EXCEEDED')
    }

    if (error?.code === 'ACTIVE_CONTRACT_REQUIRED') {
      return responseError(dictionary.messages.activeContractRequired, 409, error.code)
    }

    if (error?.code === 'PAYROLL_PERIOD_LOCKED') {
      return responseError(error.message, 409, error.code)
    }

    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2025') return responseError(dictionary.messages.notFound, 404, 'LEAVE_NOT_FOUND')

    return responseError(dictionary.messages.operationFailed, 500, 'LEAVE_UPDATE_FAILED')
  }
}

export async function DELETE(request, routeContext) {
  const { id } = await routeContext.params
  const authorization = await authorizeAction(LEAVE_DELETE_PERMISSIONS)
  const dictionary = (await getDictionary(localeFrom(request.nextUrl.searchParams.get('locale')))).hrmLeaves

  if (!authorization.authorized) return responseError(dictionary.messages.unauthenticated, 401, 'UNAUTHENTICATED')

  const currentStaff = await getCurrentStaff(authorization.session.user.id)
  const canManage = hasAnyPermission(authorization.session, LEAVE_APPROVE_PERMISSIONS)

  await expirePendingLeaves(prisma)

  const existing = await prisma.hrmstaffleave.findUnique({
    where: { id },
    select: { staff_id: true, start_date: true, end_date: true, status: { select: { value: true } } }
  })

  if (!existing) return responseError(dictionary.messages.notFound, 404, 'LEAVE_NOT_FOUND')

  if (existing.status.value === 'EXPIRED') return responseError(dictionary.leaveExpiry.expired, 409, 'LEAVE_EXPIRED')

  if (
    !canManage &&
    (!currentStaff ||
      existing.staff_id !== currentStaff.id ||
      existing.status.value !== 'PENDING' ||
      existing.start_date < parseLeaveDate(getKabulToday()))
  ) {
    if (currentStaff && existing.staff_id === currentStaff.id && existing.status.value === 'PENDING') {
      return responseError(dictionary.leaveExpiry.editLocked, 409, 'LEAVE_EDIT_LOCKED')
    }

    return responseError(dictionary.messages.forbidden, 403, 'FORBIDDEN')
  }

  try {
    await prisma.$transaction(async transaction => {
      await assertLeavePayrollUnlocked(transaction, {
        staffId: existing.staff_id,
        ranges: [{ startDate: existing.start_date, endDate: existing.end_date }]
      })

      await removeLeaveAttendance(transaction, id)
      await transaction.hrmstaffleave.delete({ where: { id } })
      await transaction.auditlog.create({ data: { user_id: authorization.session.user.id, action: 'LEAVE_DELETED', module: 'HRM', details: { leaveId: id, staffId: existing.staff_id } } })
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable })

    return Response.json({ success: true, message: dictionary.messages.deleted })
  } catch (error) {
    if (error?.code === 'PAYROLL_PERIOD_LOCKED') {
      return responseError(error.message, 409, error.code)
    }

    return responseError(dictionary.messages.operationFailed, 500, 'LEAVE_DELETE_FAILED')
  }
}
