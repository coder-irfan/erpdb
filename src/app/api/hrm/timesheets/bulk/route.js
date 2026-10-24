import { safeParse } from 'valibot'
import { Prisma } from '@prisma/client'

import { authorizeAction } from '@/libs/actionAuthorization'
import { activeStaffContractRelation } from '@/libs/hrmContractAccess'
import { getCurrentStaff } from '@/libs/hrmLeaves'
import {
  ATTENDANCE_BULK_UPDATE_PERMISSIONS,
  attendanceAuditSnapshot,
  calculateHours,
  getAttendanceDateGuard,
  isLinkedLeaveAttendance,
  normalizeAttendanceInput,
  parseDate,
  resolveOpenProjectTimeTarget,
  syncProjectActualHours
} from '@/libs/hrmTimesheets'
import { prisma } from '@/libs/prisma'
import { syncTaskActualHours } from '@/libs/taskTimeTracking'
import { createTimesheetSchema, DATE_PATTERN } from '@/schemas/hrm/timesheets'
import { getDictionary } from '@/utils/getDictionary'
import { hasAnyPermission, hasAttendancePayrollOverrideRole } from '@/utils/rbac'

const MAX_BULK_RECORDS = 1_000
const responseError = (error, status, code) => Response.json({ success: false, error, code }, { status })
const localeFrom = value => (['en', 'fa', 'ps'].includes(value) ? value : 'en')

export async function POST(request) {
  const authorization = await authorizeAction()
  let payload

  try {
    payload = await request.json()
  } catch {
    return responseError('Invalid request body.', 400, 'INVALID_REQUEST')
  }

  const locale = localeFrom(payload?.locale)
  const dictionary = (await getDictionary(locale)).hrmTimesheets

  if (!authorization.authorized) {
    return responseError(
      authorization.code === 'UNAUTHENTICATED' ? dictionary.messages.unauthenticated : dictionary.messages.forbidden,
      authorization.code === 'UNAUTHENTICATED' ? 401 : 403,
      authorization.code
    )
  }

  const canOverridePayrollLock = hasAttendancePayrollOverrideRole(authorization.session)

  if (!canOverridePayrollLock && !hasAnyPermission(authorization.session, ATTENDANCE_BULK_UPDATE_PERMISSIONS)) {
    return responseError(dictionary.messages.forbidden, 403, 'FORBIDDEN')
  }

  const canManage = canOverridePayrollLock || hasAnyPermission(authorization.session, ['hrm:write'])
  const currentStaff = canManage ? null : await getCurrentStaff(authorization.session.user.id)

  if (!canManage && !currentStaff) {
    return responseError(dictionary.messages.forbidden, 403, 'STAFF_PROFILE_REQUIRED')
  }

  const date = payload?.date

  if (!DATE_PATTERN.test(date || '') || !parseDate(date)) {
    return responseError(dictionary.validation.dateInvalid, 400, 'INVALID_DATE')
  }

  const guard = await getAttendanceDateGuard(date)

  const payrollOverride = payload?.payrollOverride === true && canOverridePayrollLock
  const holidayOverride = payload?.holidayOverride === true && canOverridePayrollLock

  if (guard.isFuture) {
    return responseError(dictionary.messages.futureDateBlocked, 409, guard.code)
  }

  if (guard.payrollLocked && !payrollOverride) {
    return responseError(dictionary.messages.payrollLocked, 409, guard.code)
  }

  if (guard.nonWorkingReason === 'PUBLIC_HOLIDAY' && !holidayOverride) {
    return responseError(dictionary.messages.holidayAttendanceBlocked, 409, 'HOLIDAY_ATTENDANCE_BLOCKED')
  }

  if (!Array.isArray(payload?.records) || payload.records.length === 0 || payload.records.length > MAX_BULK_RECORDS) {
    return responseError(dictionary.validation.invalidSubmission, 400, 'INVALID_BULK_RECORDS')
  }

  const staffIds = new Set()
  const records = []

  for (const item of payload.records) {
    const validation = safeParse(createTimesheetSchema(dictionary.validation), {
      staff_id: item?.staff_id,
      status: item?.status,
      date,
      check_in_time: item?.check_in_time || '',
      check_out_time: item?.check_out_time || '',
      project_id: item?.project_id || '',
      task_id: item?.task_id || '',
      notes: item?.notes || ''
    })

    if (!validation.success) {
      return responseError(
        validation.issues[0]?.message || dictionary.validation.invalidSubmission,
        400,
        'VALIDATION_ERROR'
      )
    }

    if (staffIds.has(validation.output.staff_id)) {
      return responseError(dictionary.validation.invalidSubmission, 400, 'DUPLICATE_STAFF')
    }

    const hours = calculateHours(date, validation.output.check_in_time, validation.output.check_out_time)

    if (Number.isNaN(hours)) {
      return responseError(dictionary.validation.checkoutBeforeCheckin, 400, 'INVALID_TIME_RANGE')
    }

    staffIds.add(validation.output.staff_id)
    records.push({
      ...validation.output,
      preserveTarget: !Object.hasOwn(item, 'project_id') && !Object.hasOwn(item, 'task_id')
    })
  }

  if (!canManage && records.some(record => record.staff_id !== currentStaff.id)) {
    return responseError(dictionary.messages.forbidden, 403, 'FORBIDDEN')
  }

  try {
    const day = parseDate(date)
    const ids = [...staffIds]

    const timeTargets = await Promise.all(
      records.map(record => resolveOpenProjectTimeTarget({ projectId: record.project_id, taskId: record.task_id }))
    )

    const invalidTarget = timeTargets.find(target => !target.valid)

    if (invalidTarget) {
      return responseError(
        invalidTarget.code === 'PROJECT_TIMESHEETS_LOCKED'
          ? 'This project is completed and no longer accepts timesheets.'
          : 'Select a valid project and task.',
        409,
        invalidTarget.code
      )
    }

    const [activeStaff, existing] = await Promise.all([
      prisma.hrmstaff.findMany({
        where: { id: { in: ids }, status: 'ACTIVE', contracts: activeStaffContractRelation({ startDate: day }) },
        select: { id: true }
      }),
      prisma.hrmstafftimesheet.findMany({
        where: { date: day, staff_id: { in: ids } }
      })
    ])

    if (activeStaff.length !== ids.length) {
      return responseError(dictionary.messages.staffNotFound, 404, 'STAFF_NOT_FOUND')
    }

    const existingByStaffId = new Map(existing.map(item => [item.staff_id, item]))
    const editableRecords = records.filter(item => !isLinkedLeaveAttendance(existingByStaffId.get(item.staff_id)))
    const createdCount = editableRecords.filter(item => !existingByStaffId.has(item.staff_id)).length

    const targetByStaff = new Map(records.map((record, index) => [record.staff_id, timeTargets[index]]))

    const affectedProjectIds = [
      ...existing.map(item => item.project_id),
      ...timeTargets.map(target => target.project_id)
    ]

    const affectedTaskIds = [...existing.map(item => item.task_id), ...timeTargets.map(target => target.task_id)]

    await prisma.$transaction(
      async transaction => {
        const currentRecords = await transaction.hrmstafftimesheet.findMany({
          where: { date: day, staff_id: { in: ids } }
        })

        const currentByStaff = new Map(currentRecords.map(record => [record.staff_id, record]))
        const auditEntries = []

        for (const item of editableRecords) {
          const before = currentByStaff.get(item.staff_id)

          if (isLinkedLeaveAttendance(before)) throw new Error('APPROVED_LEAVE_LOCKED')
          if (before?.project_id) affectedProjectIds.push(before.project_id)
          if (before?.task_id) affectedTaskIds.push(before.task_id)

          const target =
            item.preserveTarget && before
              ? { project_id: before.project_id, task_id: before.task_id }
              : targetByStaff.get(item.staff_id)

          const updated = await transaction.hrmstafftimesheet.upsert({
            where: { staff_id_date: { staff_id: item.staff_id, date: day } },
            create: {
              staff_id: item.staff_id,
              date: day,
              project_id: target.project_id,
              task_id: target.task_id,
              ...normalizeAttendanceInput(item, date)
            },
            update: {
              project_id: target.project_id,
              task_id: target.task_id,
              ...normalizeAttendanceInput(item, date)
            }
          })

          const previousValues = attendanceAuditSnapshot(before)
          const newValues = attendanceAuditSnapshot(updated)

          const comparableBefore = previousValues && { ...previousValues, updated_at: null }
          const comparableAfter = { ...newValues, updated_at: null }

          if (JSON.stringify(comparableBefore) !== JSON.stringify(comparableAfter)) {
            auditEntries.push({
              user_id: authorization.session.user.id,
              action: before ? 'ATTENDANCE_UPDATED' : 'ATTENDANCE_CREATED',
              module: 'HRM',
              details: {
                timesheetId: updated.id,
                staffId: updated.staff_id,
                date,
                previousValues,
                newValues,
                payrollOverride: guard.payrollLocked && payrollOverride,
                holidayOverride: guard.nonWorkingReason === 'PUBLIC_HOLIDAY' && holidayOverride
              }
            })
          }
        }

        if (auditEntries.length) await transaction.auditlog.createMany({ data: auditEntries })

        await syncProjectActualHours(transaction, affectedProjectIds)
        await syncTaskActualHours(transaction, affectedTaskIds)

        await transaction.auditlog.create({
          data: {
            user_id: authorization.session.user.id,
            action: 'ATTENDANCE_BULK_SAVED',
            module: 'HRM',
            details: {
              date,
              requestedCount: records.length,
              savedCount: editableRecords.length,
              createdCount,
              payrollOverride: guard.payrollLocked && payrollOverride,
              holidayOverride: guard.nonWorkingReason === 'PUBLIC_HOLIDAY' && holidayOverride
            }
          }
        })
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable, timeout: 60000 }
    )

    return Response.json({
      success: true,
      data: { count: editableRecords.length, createdCount, lockedCount: records.length - editableRecords.length },
      message:
        dictionary.messages.bulkSaved?.replace('{count}', String(editableRecords.length)) ||
        `${editableRecords.length} attendance records saved.`
    })
  } catch (error) {
    if (error.message === 'APPROVED_LEAVE_LOCKED')
      return responseError(dictionary.messages.leaveLocked, 409, 'APPROVED_LEAVE_LOCKED')

    return responseError(dictionary.messages.operationFailed, 500, 'BULK_ATTENDANCE_FAILED')
  }
}
