import 'server-only'

import { Prisma } from '@prisma/client'

import { WORK_ATTENDANCE_STATUS_VALUES } from '@/data/systemStatuses'
import { activeStaffContractRelation } from '@/libs/hrmContractAccess'
import { prisma } from '@/libs/prisma'
import { combineUtcDateTime, getDateKeyInTimeZone, toUtcDateOnly, utcDateKey } from '@/utils/utcDate'
import { isAfghanistanWorkingDay } from '@/utils/payrollCalendar'
import { formatDisplayDate } from '@/utils/afghanDate'

export const ATTENDANCE_READ_PERMISSIONS = ['hrm_timesheet:read']
export const ATTENDANCE_CREATE_PERMISSIONS = ['hrm_timesheet:create']
export const ATTENDANCE_UPDATE_PERMISSIONS = ['hrm_timesheet:update']
export const ATTENDANCE_BULK_UPDATE_PERMISSIONS = ['hrm_timesheet:bulk_update']
export const ATTENDANCE_DELETE_PERMISSIONS = ['hrm_timesheet:delete']
export const WORK_ATTENDANCE_STATUSES = WORK_ATTENDANCE_STATUS_VALUES

const attendanceSelect = {
  id: true,
  staff_id: true,
  project_id: true,
  task_id: true,
  leave_id: true,
  status: true,
  date: true,
  check_in_time: true,
  check_out_time: true,
  hours_worked: true,
  notes: true,
  created_at: true,
  updated_at: true,
  staff: { select: { id: true, first_name: true, last_name: true, profile_image: true, position: true, email: true } },
  project: { select: { id: true, title: true, status: { select: { value: true } } } },
  task: { select: { id: true, title: true } }
}

export const getKabulToday = () => getDateKeyInTimeZone('Asia/Kabul')
export const parseDate = toUtcDateOnly
export const dateToString = utcDateKey
export const timeToString = value => value?.toISOString().slice(11, 16) ?? null
export const combineDateTime = (date, time) => (time ? combineUtcDateTime(date, time) : null)

export const resolveOpenProjectTimeTarget = async ({ projectId, taskId }) => {
  const normalizedProjectId = typeof projectId === 'string' ? projectId.trim() : ''
  const normalizedTaskId = typeof taskId === 'string' ? taskId.trim() : ''

  if (!normalizedProjectId && !normalizedTaskId) return { valid: true, project_id: null, task_id: null }

  const task = normalizedTaskId
    ? await prisma.task.findUnique({ where: { id: normalizedTaskId }, select: { id: true, project_id: true } })
    : null

  const effectiveProjectId = normalizedProjectId || task?.project_id || ''

  if (!effectiveProjectId || (normalizedTaskId && (!task || task.project_id !== effectiveProjectId))) {
    return { valid: false, code: 'INVALID_PROJECT_TASK' }
  }

  const project = await prisma.project.findUnique({
    where: { id: effectiveProjectId },
    select: { id: true, status: { select: { value: true } } }
  })

  if (!project) return { valid: false, code: 'INVALID_PROJECT_TASK' }

  if (!['PLANNING', 'IN_PROGRESS', 'ON_HOLD'].includes(project.status.value)) {
    return { valid: false, code: 'PROJECT_TIMESHEETS_LOCKED' }
  }

  return { valid: true, project_id: project.id, task_id: task?.id || null }
}

export const getAttendanceDateGuard = async date => {
  const today = getKabulToday()
  const isFuture = date > today
  const attendanceMonth = date.slice(0, 7)
  const currentMonth = today.slice(0, 7)
  const isHistoricalMonth = attendanceMonth < currentMonth
  const attendanceDate = toUtcDateOnly(date)

  const [paidPayroll, holiday] = await Promise.all([
    isFuture || !isHistoricalMonth
      ? null
      : prisma.financesalary.findFirst({
          where: { timesheet_month: attendanceMonth, status: { in: ['FINALIZED', 'PAID'] } },
          select: { id: true }
        }),
    attendanceDate
      ? prisma.companyholiday.findFirst({
          where: { is_active: true, date: { lte: attendanceDate }, end_date: { gte: attendanceDate } },
          select: { date: true, end_date: true, name: true, name_en: true, name_fa: true, name_ps: true, type: true }
        })
      : null
  ])

  const payrollLocked = Boolean(paidPayroll)
  const isWorkingDay = isAfghanistanWorkingDay(attendanceDate, holiday ? [holiday.date] : [])

  return {
    today,
    isFuture,
    payrollLocked,
    isWorkingDay,
    nonWorkingReason: holiday ? 'PUBLIC_HOLIDAY' : isWorkingDay ? null : 'FRIDAY',
    holidayName: holiday?.name || null,
    holidayNames: holiday
      ? {
          en: holiday.name_en || holiday.name,
          fa: holiday.name_fa || holiday.name,
          ps: holiday.name_ps || holiday.name
        }
      : null,
    holidayType: holiday?.type || null,
    blocked: isFuture || payrollLocked,
    code: isFuture ? 'FUTURE_ATTENDANCE_BLOCKED' : payrollLocked ? 'PAYROLL_PERIOD_LOCKED' : null
  }
}

export const calculateHours = (date, checkIn, checkOut) => {
  if (!checkIn || !checkOut) return null

  const start = combineDateTime(date, checkIn)
  const end = combineDateTime(date, checkOut)

  if (!start || !end) return Number.NaN

  const difference = end.getTime() - start.getTime()

  if (difference < 0) return Number.NaN

  return new Prisma.Decimal((difference / 3_600_000).toFixed(2))
}

export const syncProjectActualHours = async (transaction, projectIds) => {
  const ids = [...new Set(projectIds.filter(Boolean))]

  if (ids.length === 0) return 0

  const [attendanceEntries, directTaskEntries] = await Promise.all([
    transaction.hrmstafftimesheet.findMany({
      where: {
        project_id: { in: ids },
        status: { in: WORK_ATTENDANCE_STATUSES },
        hours_worked: { not: null }
      },
      select: { project_id: true, task_id: true, staff_id: true, date: true, hours_worked: true }
    }),
    transaction.tasktimesheet.findMany({
      where: { project_id: { in: ids }, is_reversed: false },
      select: { project_id: true, task_id: true, staff_id: true, work_date: true, worked_hours: true }
    })
  ])

  const hoursByProject = new Map(ids.map(id => [id, new Prisma.Decimal(0)]))
  const attendanceKeys = new Set()

  const sourceKey = (projectId, taskId, staffId, date) =>
    `${projectId}:${taskId || 'PROJECT'}:${staffId}:${date?.toISOString?.().slice(0, 10) || ''}`

  for (const row of attendanceEntries) {
    attendanceKeys.add(sourceKey(row.project_id, row.task_id, row.staff_id, row.date))
    hoursByProject.set(
      row.project_id,
      (hoursByProject.get(row.project_id) || new Prisma.Decimal(0)).plus(row.hours_worked || 0)
    )
  }

  for (const row of directTaskEntries) {
    if (attendanceKeys.has(sourceKey(row.project_id, row.task_id, row.staff_id, row.work_date))) continue
    hoursByProject.set(
      row.project_id,
      (hoursByProject.get(row.project_id) || new Prisma.Decimal(0)).plus(row.worked_hours || 0)
    )
  }

  await Promise.all(
    ids.map(projectId =>
      transaction.project.update({
        where: { id: projectId },
        data: { actual_hours: hoursByProject.get(projectId) || new Prisma.Decimal(0) }
      })
    )
  )

  return ids.length
}

const leaveRequestPattern = /^Approved leave request (.+)$/i

export const isLinkedLeaveAttendance = record => Boolean(record?.leave_id || record?.notes?.match(leaveRequestPattern))

export const attendanceAuditSnapshot = record =>
  record
    ? {
        id: record.id,
        staff_id: record.staff_id,
        date: dateToString(record.date),
        status: record.status,
        check_in_time: record.check_in_time?.toISOString() ?? null,
        check_out_time: record.check_out_time?.toISOString() ?? null,
        hours_worked: record.hours_worked?.toString() ?? null,
        notes: record.notes ?? null,
        project_id: record.project_id ?? null,
        task_id: record.task_id ?? null,
        leave_id: record.leave_id ?? null,
        created_at: record.created_at?.toISOString() ?? null,
        updated_at: record.updated_at?.toISOString() ?? null
      }
    : null

export const normalizeAttendance = (
  record,
  leaveLabels = new Map(),
  approvedLeaveTemplate = 'Approved Leave Request ({details})'
) => {
  const leaveMatch = record.notes?.match(leaveRequestPattern)
  const leaveId = record.leave_id || leaveMatch?.[1] || null
  const leaveLabel = leaveId ? leaveLabels.get(leaveId) : null

  return {
    ...record,
    date: dateToString(record.date),
    check_in_time: timeToString(record.check_in_time),
    check_out_time: timeToString(record.check_out_time),
    hours_worked: record.hours_worked?.toFixed(2) ?? null,
    created_at: record.created_at.toISOString(),
    updated_at: record.updated_at.toISOString(),
    notes: leaveMatch ? approvedLeaveTemplate.replace('{details}', leaveLabel || '') : record.notes,
    leave_request_id: leaveId,
    staff: {
      ...record.staff,
      full_name: `${record.staff.first_name} ${record.staff.last_name}`.trim()
    }
  }
}

export const normalizeAttendanceInput = (values, date) => {
  const isPresent = WORK_ATTENDANCE_STATUSES.includes(values.status)
  const checkIn = isPresent ? values.check_in_time || null : null
  const checkOut = isPresent ? values.check_out_time || null : null

  return {
    status: values.status,
    check_in_time: combineDateTime(date, checkIn),
    check_out_time: combineDateTime(date, checkOut),
    hours_worked: isPresent ? calculateHours(date, checkIn, checkOut) : null,
    notes: values.notes || null
  }
}

export const getAttendanceDashboard = async ({
  date,
  month,
  year,
  staffId,
  status,
  search,
  page = 1,
  limit = 10,
  scopeStaffId = null,
  locale = 'en',
  dictionary = null
}) => {
  const selectedDate = date || getKabulToday()
  const dayStart = parseDate(selectedDate)

  if (!dayStart) throw new TypeError('Invalid attendance date')

  const useMonthRange = Number.isInteger(month) && Number.isInteger(year)
  const rangeStart = useMonthRange ? new Date(Date.UTC(year, month - 1, 1)) : dayStart
  const rangeEnd = useMonthRange ? new Date(Date.UTC(year, month, 1)) : new Date(dayStart.getTime() + 86_400_000)

  const recordWhere = {
    date: { gte: rangeStart, lt: rangeEnd },
    ...(scopeStaffId ? { staff_id: scopeStaffId } : staffId && { staff_id: staffId }),
    ...(status && { status }),
    ...(search && {
      staff: {
        is: {
          OR: [
            { first_name: { contains: search } },
            { last_name: { contains: search } },
            { email: { contains: search } },
            { position: { contains: search } }
          ]
        }
      }
    })
  }

  const dailyWhere = { date: dayStart, ...(scopeStaffId && { staff_id: scopeStaffId }) }

  const [records, totalCount, dailyRecords, activeStaff, guard] = await Promise.all([
    prisma.hrmstafftimesheet.findMany({
      where: recordWhere,
      select: attendanceSelect,
      orderBy: { created_at: 'desc' },
      skip: (page - 1) * limit,
      take: limit
    }),
    prisma.hrmstafftimesheet.count({ where: recordWhere }),
    prisma.hrmstafftimesheet.findMany({ where: dailyWhere, select: attendanceSelect }),
    prisma.hrmstaff.findMany({
      where: {
        status: 'ACTIVE',
        contracts: activeStaffContractRelation({ startDate: dayStart }),
        ...(scopeStaffId && { id: scopeStaffId })
      },
      select: { id: true, first_name: true, last_name: true, profile_image: true, position: true },
      orderBy: [{ first_name: 'asc' }, { last_name: 'asc' }]
    }),
    getAttendanceDateGuard(selectedDate)
  ])

  const markedIds = new Set(dailyRecords.map(record => record.staff_id))

  const leaveIds = dailyRecords
    .map(record => record.leave_id || record.notes?.match(leaveRequestPattern)?.[1])
    .filter(Boolean)

  const approvedLeaves = leaveIds.length
    ? await prisma.hrmstaffleave.findMany({
        where: { id: { in: [...new Set(leaveIds)] } },
        select: { id: true, start_date: true, end_date: true, leave_type: { select: { label: true } } }
      })
    : []

  const leaveLabels = new Map(
    approvedLeaves.map(leave => [
      leave.id,
      `${leave.leave_type.label}, ${formatDisplayDate(leave.start_date, locale)} - ${formatDisplayDate(leave.end_date, locale)}`
    ])
  )

  const expectedStaff = guard.isWorkingDay ? activeStaff : []

  const unmarkedStaff = expectedStaff
    .filter(staff => !markedIds.has(staff.id))
    .map(staff => ({ ...staff, full_name: `${staff.first_name} ${staff.last_name}`.trim() }))

  const dailyRecordByStaffId = new Map(
    dailyRecords.map(record => [
      record.staff_id,
      normalizeAttendance(record, leaveLabels, dictionary?.drawer?.approvedLeaveRequest)
    ])
  )

  const attendanceStaff = activeStaff.map(staff => ({
    ...staff,
    full_name: `${staff.first_name} ${staff.last_name}`.trim(),
    record: dailyRecordByStaffId.get(staff.id) || null
  }))

  return {
    records: records.map(record => normalizeAttendance(record, leaveLabels, dictionary?.drawer?.approvedLeaveRequest)),
    totalCount,
    page,
    totalPages: Math.max(1, Math.ceil(totalCount / limit)),
    unmarkedStaff,
    attendanceStaff,
    guard,
    summary: {
      total_present: dailyRecords.filter(record => WORK_ATTENDANCE_STATUSES.includes(record.status)).length,
      total_absent: dailyRecords.filter(record => record.status === 'ABSENT').length,
      total_leave: dailyRecords.filter(record => record.status?.startsWith('LEAVE')).length,
      unmarked_count: unmarkedStaff.length
    }
  }
}

export { attendanceSelect }
