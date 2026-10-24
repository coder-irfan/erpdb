import { Prisma } from '@prisma/client'
import { safeParse } from 'valibot'

import { authorizeAction } from '@/libs/actionAuthorization'
import {
  ATTENDANCE_DELETE_PERMISSIONS,
  ATTENDANCE_UPDATE_PERMISSIONS,
  attendanceAuditSnapshot,
  calculateHours,
  dateToString,
  getAttendanceDateGuard,
  isLinkedLeaveAttendance,
  normalizeAttendance,
  normalizeAttendanceInput,
  syncProjectActualHours,
  attendanceSelect
} from '@/libs/hrmTimesheets'
import { getCurrentStaff } from '@/libs/hrmLeaves'
import { hasActiveStaffContract } from '@/libs/hrmContractAccess'
import { prisma } from '@/libs/prisma'
import { syncTaskActualHours } from '@/libs/taskTimeTracking'
import { updateTimesheetSchema } from '@/schemas/hrm/timesheets'
import { getDictionary } from '@/utils/getDictionary'
import { hasAnyPermission, hasAttendancePayrollOverrideRole } from '@/utils/rbac'

const responseError = (error, status, code) => Response.json({ success: false, error, code }, { status })
const localeFrom = value => (['en', 'fa', 'ps'].includes(value) ? value : 'en')

export async function PUT(request, context) {
  const { id } = await context.params
  const authorization = await authorizeAction()
  let payload

  try {
    payload = await request.json()
  } catch {
    return responseError('Invalid request body.', 400, 'INVALID_REQUEST')
  }

  const dictionary = (await getDictionary(localeFrom(payload?.locale))).hrmTimesheets

  if (!authorization.authorized) {
    return responseError(
      authorization.code === 'UNAUTHENTICATED' ? dictionary.messages.unauthenticated : dictionary.messages.forbidden,
      authorization.code === 'UNAUTHENTICATED' ? 401 : 403,
      authorization.code
    )
  }

  const canOverridePayrollLock = hasAttendancePayrollOverrideRole(authorization.session)

  if (!canOverridePayrollLock && !hasAnyPermission(authorization.session, ATTENDANCE_UPDATE_PERMISSIONS)) {
    return responseError(dictionary.messages.forbidden, 403, 'FORBIDDEN')
  }

  const canManage = canOverridePayrollLock || hasAnyPermission(authorization.session, ['hrm:write'])
  const currentStaff = canManage ? null : await getCurrentStaff(authorization.session.user.id)

  if (!canManage && !currentStaff) return responseError(dictionary.messages.forbidden, 403, 'STAFF_PROFILE_REQUIRED')

  const validation = safeParse(updateTimesheetSchema(dictionary.validation), {
    status: payload?.status,
    check_in_time: payload?.check_in_time || '',
    check_out_time: payload?.check_out_time || '',
    notes: payload?.notes || ''
  })

  if (!validation.success) return responseError(validation.issues[0]?.message, 400, 'VALIDATION_ERROR')

  try {
    const existing = await prisma.hrmstafftimesheet.findUnique({ where: { id } })

    if (!existing) return responseError(dictionary.messages.notFound, 404, 'TIMESHEET_NOT_FOUND')
    if (!canManage && existing.staff_id !== currentStaff.id)
      return responseError(dictionary.messages.forbidden, 403, 'FORBIDDEN')
    if (isLinkedLeaveAttendance(existing))
      return responseError(dictionary.messages.leaveLocked, 409, 'APPROVED_LEAVE_LOCKED')

    const guard = await getAttendanceDateGuard(dateToString(existing.date))

    const payrollOverride = payload?.payrollOverride === true && canOverridePayrollLock
    const holidayOverride = payload?.holidayOverride === true && canOverridePayrollLock

    if (guard.isFuture) return responseError(dictionary.messages.futureDateBlocked, 409, guard.code)
    if (guard.payrollLocked && !payrollOverride)
      return responseError(dictionary.messages.payrollLocked, 409, guard.code)

    if (guard.nonWorkingReason === 'PUBLIC_HOLIDAY' && !holidayOverride) {
      return responseError(dictionary.messages.holidayAttendanceBlocked, 409, 'HOLIDAY_ATTENDANCE_BLOCKED')
    }

    if (!(await hasActiveStaffContract(prisma, { staffId: existing.staff_id, startDate: existing.date }))) {
      return responseError('Attendance is blocked outside an active contract period.', 409, 'CONTRACT_INACTIVE')
    }

    const date = dateToString(existing.date)
    const hours = calculateHours(date, validation.output.check_in_time, validation.output.check_out_time)

    if (Number.isNaN(hours))
      return responseError(dictionary.validation.checkoutBeforeCheckin, 400, 'INVALID_TIME_RANGE')

    const record = await prisma.$transaction(
      async transaction => {
        const before = await transaction.hrmstafftimesheet.findUnique({ where: { id } })

        if (!before || isLinkedLeaveAttendance(before)) throw new Error('APPROVED_LEAVE_LOCKED')

        const updated = await transaction.hrmstafftimesheet.update({
          where: { id },
          data: normalizeAttendanceInput(validation.output, date),
          select: attendanceSelect
        })

        await syncProjectActualHours(transaction, [before.project_id])
        await syncTaskActualHours(transaction, [before.task_id])

        await transaction.auditlog.create({
          data: {
            user_id: authorization.session.user.id,
            action: 'ATTENDANCE_UPDATED',
            module: 'HRM',
            details: {
              timesheetId: id,
              staffId: updated.staff_id,
              date,
              status: updated.status,
              previousValues: attendanceAuditSnapshot(before),
              newValues: attendanceAuditSnapshot(updated),
              payrollOverride: guard.payrollLocked && payrollOverride
            }
          }
        })

        return updated
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable }
    )

    return Response.json({ success: true, data: normalizeAttendance(record), message: dictionary.messages.updated })
  } catch (error) {
    if (error.message === 'APPROVED_LEAVE_LOCKED')
      return responseError(dictionary.messages.leaveLocked, 409, 'APPROVED_LEAVE_LOCKED')

    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2025') {
      return responseError(dictionary.messages.notFound, 404, 'TIMESHEET_NOT_FOUND')
    }

    return responseError(dictionary.messages.operationFailed, 500, 'ATTENDANCE_UPDATE_FAILED')
  }
}

export async function DELETE(request, context) {
  const { id } = await context.params
  const authorization = await authorizeAction(ATTENDANCE_DELETE_PERMISSIONS)
  const dictionary = (await getDictionary(localeFrom(request.nextUrl.searchParams.get('locale')))).hrmTimesheets

  if (!authorization.authorized) {
    return responseError(
      authorization.code === 'UNAUTHENTICATED' ? dictionary.messages.unauthenticated : dictionary.messages.forbidden,
      authorization.code === 'UNAUTHENTICATED' ? 401 : 403,
      authorization.code
    )
  }

  let payload

  try {
    payload = await request.json()
  } catch {
    return responseError(dictionary.void.reasonRequired, 400, 'VOID_REASON_REQUIRED')
  }

  const reason = typeof payload?.reason === 'string' ? payload.reason.trim() : ''

  if (!reason || reason.length > 2000) return responseError(dictionary.void.reasonRequired, 400, 'VOID_REASON_REQUIRED')

  const canManage = hasAnyPermission(authorization.session, ['hrm:delete'])
  const currentStaff = canManage ? null : await getCurrentStaff(authorization.session.user.id)

  if (!canManage && !currentStaff) return responseError(dictionary.messages.forbidden, 403, 'STAFF_PROFILE_REQUIRED')

  try {
    const existing = await prisma.hrmstafftimesheet.findUnique({
      where: { id }
    })

    if (!existing) return responseError(dictionary.messages.notFound, 404, 'TIMESHEET_NOT_FOUND')
    if (!canManage && existing.staff_id !== currentStaff.id)
      return responseError(dictionary.messages.forbidden, 403, 'FORBIDDEN')
    if (isLinkedLeaveAttendance(existing))
      return responseError(dictionary.messages.leaveLocked, 409, 'APPROVED_LEAVE_LOCKED')

    const guard = await getAttendanceDateGuard(dateToString(existing.date))

    const payrollOverride =
      request.nextUrl.searchParams.get('payroll_override') === 'true' &&
      hasAttendancePayrollOverrideRole(authorization.session)

    if (guard.isFuture) return responseError(dictionary.messages.futureDateBlocked, 409, guard.code)
    if (guard.payrollLocked && !payrollOverride)
      return responseError(dictionary.messages.payrollLocked, 409, guard.code)

    await prisma.$transaction(
      async transaction => {
        const deleted = await transaction.hrmstafftimesheet.delete({ where: { id } })

        if (isLinkedLeaveAttendance(deleted)) throw new Error('APPROVED_LEAVE_LOCKED')

        await syncProjectActualHours(transaction, [deleted.project_id])
        await syncTaskActualHours(transaction, [deleted.task_id])

        await transaction.auditlog.create({
          data: {
            user_id: authorization.session.user.id,
            action: 'ATTENDANCE_VOIDED',
            module: 'HRM',
            details: {
              timesheetId: id,
              staffId: deleted.staff_id,
              date: dateToString(deleted.date),
              reason,
              previousValues: attendanceAuditSnapshot(deleted),
              newValues: null,
              payrollOverride: guard.payrollLocked && payrollOverride
            }
          }
        })
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable }
    )

    return Response.json({ success: true, message: dictionary.void.success })
  } catch (error) {
    if (error.message === 'APPROVED_LEAVE_LOCKED')
      return responseError(dictionary.messages.leaveLocked, 409, 'APPROVED_LEAVE_LOCKED')

    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2025') {
      return responseError(dictionary.messages.notFound, 404, 'TIMESHEET_NOT_FOUND')
    }

    return responseError(dictionary.messages.operationFailed, 500, 'ATTENDANCE_DELETE_FAILED')
  }
}
