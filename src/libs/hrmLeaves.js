import 'server-only'

import { STATUS_GROUPS, WORK_ATTENDANCE_STATUS_VALUES } from '@/data/systemStatuses'
import { getActiveStaffContract } from '@/libs/hrmContractAccess'
import { prisma } from '@/libs/prisma'
import { syncProjectActualHours } from '@/libs/hrmTimesheets'
import {
  calculateLeaveWorkingDays,
  getKabulToday,
  getLeaveWorkingDateKeys,
  leaveDateToString,
  parseLeaveDate
} from '@/utils/leaveDates'
import { expandHolidayDateKeys } from '@/utils/payrollCalendar'

export { calculateLeaveDays, calculateLeaveWorkingDays, parseLeaveDate } from '@/utils/leaveDates'

export const LEAVE_READ_PERMISSIONS = ['hrm_leave:read']
export const LEAVE_CREATE_PERMISSIONS = ['hrm_leave:create']
export const LEAVE_UPDATE_PERMISSIONS = ['hrm_leave:update']
export const LEAVE_APPROVE_PERMISSIONS = ['hrm_leave:approve']
export const LEAVE_APPROVED_CANCELLATION_PERMISSIONS = ['hrm_leave:cancel_approved']

const LEAVE_ATTENDANCE_STATUSES = STATUS_GROUPS.LEAVE_ATTENDANCE

const getMonthKeys = (startDate, endDate) => {
  const start = new Date(Date.UTC(startDate.getUTCFullYear(), startDate.getUTCMonth(), 1))
  const end = new Date(Date.UTC(endDate.getUTCFullYear(), endDate.getUTCMonth(), 1))
  const months = []

  for (const cursor = start; cursor <= end; cursor.setUTCMonth(cursor.getUTCMonth() + 1)) {
    months.push(`${cursor.getUTCFullYear()}-${String(cursor.getUTCMonth() + 1).padStart(2, '0')}`)
  }

  return months
}

export const getLeavePayrollLock = async (transaction, { staffId, ranges }) => {
  const monthKeys = [...new Set(ranges.flatMap(({ startDate, endDate }) => getMonthKeys(startDate, endDate)))]

  if (monthKeys.length === 0) return null

  return transaction.financesalary.findFirst({
    where: {
      staff_id: staffId,
      timesheet_month: { in: monthKeys },
      status: { in: ['FINALIZED', 'PAID'] }
    },
    select: { id: true, timesheet_month: true, status: true }
  })
}

export const assertLeavePayrollUnlocked = async (transaction, parameters) => {
  const payrollLock = await getLeavePayrollLock(transaction, parameters)

  if (!payrollLock) return

  const error = new Error('Payroll for this leave period has been finalized. The leave record is read-only.')

  error.code = 'PAYROLL_PERIOD_LOCKED'
  error.payroll = payrollLock
  throw error
}

export const getCurrentStaff = userId =>
  prisma.hrmstaff.findUnique({
    where: { user_id: userId },
    select: { id: true, first_name: true, last_name: true, position: true, email: true }
  })

export const leaveSelect = {
  id: true,
  staff_id: true,
  leave_type_id: true,
  status_id: true,
  approved_by_id: true,
  approved_by_user_id: true,
  start_date: true,
  end_date: true,
  total_days: true,
  duration_type: true,
  half_day_shift: true,
  is_paid: true,
  reason: true,
  created_at: true,
  updated_at: true,
  staff: { select: { id: true, first_name: true, last_name: true, profile_image: true, position: true, email: true } },
  leave_type: { select: { id: true, label: true, value: true, leave_behavior: true, is_active: true } },
  status: { select: { id: true, label: true, value: true, is_active: true } },
  approved_by: { select: { id: true, first_name: true, last_name: true, position: true } },
  approved_by_user: { select: { id: true, name: true, email: true } }
}

export const normalizeLeave = leave => ({
  ...leave,
  total_days: Number(leave.total_days),
  start_date: leaveDateToString(leave.start_date),
  end_date: leaveDateToString(leave.end_date),
  created_at: leave.created_at.toISOString(),
  updated_at: leave.updated_at.toISOString(),
  staff: {
    ...leave.staff,
    full_name: `${leave.staff.first_name} ${leave.staff.last_name}`.trim()
  },
  leave_type: leave.leave_type,
  approved_by: leave.approved_by
    ? {
        ...leave.approved_by,
        full_name: `${leave.approved_by.first_name} ${leave.approved_by.last_name}`.trim()
      }
    : leave.approved_by_user
      ? {
          id: leave.approved_by_user.id,
          full_name: leave.approved_by_user.name || leave.approved_by_user.email
        }
      : null
})

export const expirePendingLeaves = async (client, { today = getKabulToday() } = {}) => {
  const [expiredStatus, pendingLeaves] = await Promise.all([
    client.option.findFirst({
      where: { category: 'LEAVE_STATUS', value: 'EXPIRED', is_active: true },
      select: { id: true }
    }),
    client.hrmstaffleave.findMany({
      where: {
        end_date: { lt: parseLeaveDate(today) },
        status: { is: { category: 'LEAVE_STATUS', value: 'PENDING' } }
      },
      select: { id: true, staff_id: true, end_date: true }
    })
  ])

  if (!expiredStatus || pendingLeaves.length === 0) return 0

  const expired = await client.hrmstaffleave.updateMany({
    where: {
      id: { in: pendingLeaves.map(leave => leave.id) },
      status: { is: { category: 'LEAVE_STATUS', value: 'PENDING' } }
    },
    data: { status_id: expiredStatus.id }
  })

  if (expired.count > 0) {
    await client.auditlog.createMany({
      data: pendingLeaves.map(leave => ({
        action: 'LEAVE_EXPIRED',
        module: 'HRM',
        details: {
          leaveId: leave.id,
          staffId: leave.staff_id,
          endDate: leaveDateToString(leave.end_date),
          automatic: true
        }
      }))
    })
  }

  return expired.count
}

export const createLeaveAttendance = async (transaction, leave) => {
  const holidays = await transaction.companyholiday.findMany({
    where: { is_active: true, date: { lte: leave.end_date }, end_date: { gte: leave.start_date } },
    select: { date: true, end_date: true }
  })

  const holidayDates = expandHolidayDateKeys(holidays, leave.start_date, leave.end_date)

  const dates = getLeaveWorkingDateKeys(leave.start_date, leave.end_date, holidayDates).map(
    date => new Date(`${date}T00:00:00.000Z`)
  )

  if (dates.length === 0) return 0

  const existingRecords = await transaction.hrmstafftimesheet.findMany({
    where: { staff_id: leave.staff_id, date: { in: dates } },
    select: {
      id: true,
      date: true,
      status: true,
      project_id: true,
      check_in_time: true,
      check_out_time: true,
      hours_worked: true,
      notes: true
    }
  })

  const existingByDate = new Map(existingRecords.map(record => [record.date.getTime(), record]))
  const affectedProjectIds = existingRecords.map(record => record.project_id).filter(Boolean)

  await transaction.hrmleaveattendancebackup.createMany({
    data: dates.map(date => {
      const existing = existingByDate.get(date.getTime())

      return {
        leave_id: leave.id,
        staff_id: leave.staff_id,
        date,
        record_existed: Boolean(existing),
        original_status: existing?.status || null,
        original_project_id: existing?.project_id || null,
        original_check_in_time: existing?.check_in_time || null,
        original_check_out_time: existing?.check_out_time || null,
        original_hours_worked: existing?.hours_worked || null,
        original_notes: existing?.notes || null
      }
    }),
    skipDuplicates: true
  })

  if (leave.duration_type !== 'HALF_DAY') {
    const missingDates = dates.filter(date => !existingByDate.has(date.getTime()))

    if (missingDates.length > 0) {
      await transaction.hrmstafftimesheet.createMany({
        data: missingDates.map(date => ({
          leave_id: leave.id,
          staff_id: leave.staff_id,
          date,
          status: leave.is_paid ? 'LEAVE_PAID' : 'LEAVE_UNPAID',
          notes: `Approved leave request ${leave.id}`
        })),
        skipDuplicates: true
      })
    }

    await transaction.hrmstafftimesheet.updateMany({
      where: { staff_id: leave.staff_id, date: { in: dates } },
      data: {
        leave_id: leave.id,
        status: leave.is_paid ? 'LEAVE_PAID' : 'LEAVE_UNPAID',
        check_in_time: null,
        check_out_time: null,
        hours_worked: null,
        notes: `Approved leave request ${leave.id}`
      }
    })

    await syncProjectActualHours(transaction, affectedProjectIds)

    return dates.length
  }

  for (const date of dates) {
    const existing = existingByDate.get(date.getTime())

    const preservesWorkedTime =
      existing &&
      (WORK_ATTENDANCE_STATUS_VALUES.includes(existing.status) ||
        existing.hours_worked != null ||
        existing.check_in_time != null ||
        existing.check_out_time != null)

    if (preservesWorkedTime) {
      const leaveNote = `Approved half-day leave request ${leave.id}`

      await transaction.hrmstafftimesheet.update({
        where: { id: existing.id },
        data: {
          leave_id: leave.id,
          notes: existing.notes ? `${existing.notes}\n${leaveNote}` : leaveNote
        }
      })
    } else {
      await transaction.hrmstafftimesheet.upsert({
        where: { staff_id_date: { staff_id: leave.staff_id, date } },
        update: {
          leave_id: leave.id,
          status: leave.is_paid ? 'LEAVE_PAID' : 'LEAVE_UNPAID',
          check_in_time: null,
          check_out_time: null,
          hours_worked: null,
          notes: `Approved leave request ${leave.id}`
        },
        create: {
          leave_id: leave.id,
          staff_id: leave.staff_id,
          date,
          status: leave.is_paid ? 'LEAVE_PAID' : 'LEAVE_UNPAID',
          notes: `Approved leave request ${leave.id}`
        }
      })
    }
  }

  await syncProjectActualHours(transaction, affectedProjectIds)

  return dates.length
}

export const removeLeaveAttendance = async (transaction, leaveId) => {
  const backups = await transaction.hrmleaveattendancebackup.findMany({
    where: { leave_id: leaveId },
    orderBy: { date: 'asc' }
  })

  const linkedRecords = await transaction.hrmstafftimesheet.findMany({
    where: { leave_id: leaveId },
    select: { project_id: true }
  })

  const affectedProjectIds = [
    ...backups.map(backup => backup.original_project_id),
    ...linkedRecords.map(record => record.project_id)
  ]

  for (const backup of backups) {
    if (backup.record_existed) {
      await transaction.hrmstafftimesheet.updateMany({
        where: { staff_id: backup.staff_id, date: backup.date, leave_id: leaveId },
        data: {
          leave_id: null,
          status: backup.original_status,
          project_id: backup.original_project_id,
          check_in_time: backup.original_check_in_time,
          check_out_time: backup.original_check_out_time,
          hours_worked: backup.original_hours_worked,
          notes: backup.original_notes
        }
      })
    } else {
      await transaction.hrmstafftimesheet.deleteMany({
        where: { staff_id: backup.staff_id, date: backup.date, leave_id: leaveId }
      })
    }
  }

  if (backups.length === 0) {
    await transaction.hrmstafftimesheet.deleteMany({
      where: { leave_id: leaveId, status: { in: LEAVE_ATTENDANCE_STATUSES } }
    })
    await transaction.hrmstafftimesheet.updateMany({
      where: { leave_id: leaveId },
      data: { leave_id: null }
    })
  }

  await transaction.hrmleaveattendancebackup.deleteMany({ where: { leave_id: leaveId } })
  await syncProjectActualHours(transaction, affectedProjectIds)

  return backups.length
}

export const hasOverlappingLeave = async (
  transaction,
  { staffId, startDate, endDate, durationType = 'FULL_DAY', halfDayShift = null, excludeId = null }
) => {
  const overlappingLeaves = await transaction.hrmstaffleave.findMany({
    where: {
      staff_id: staffId,
      ...(excludeId ? { NOT: { id: excludeId } } : {}),
      start_date: { lte: endDate },
      end_date: { gte: startDate },
      status: { is: { category: 'LEAVE_STATUS', value: { in: ['PENDING', 'APPROVED'] } } }
    },
    select: { id: true, start_date: true, end_date: true, duration_type: true, half_day_shift: true }
  })

  return overlappingLeaves.find(existing => {
    const isComplementaryHalfDay =
      durationType === 'HALF_DAY' &&
      Boolean(halfDayShift) &&
      existing.duration_type === 'HALF_DAY' &&
      Boolean(existing.half_day_shift) &&
      existing.start_date.getTime() === startDate.getTime() &&
      existing.end_date.getTime() === endDate.getTime() &&
      existing.half_day_shift !== halfDayShift

    return !isComplementaryHalfDay
  })
}

export const getHolidayDateKeys = async (client, startDate, endDate) => {
  const holidays = await client.companyholiday.findMany({
    where: { is_active: true, date: { lte: endDate }, end_date: { gte: startDate } },
    select: { date: true, end_date: true }
  })

  return expandHolidayDateKeys(holidays, startDate, endDate)
}

export const getLeaveBalance = async (
  client,
  { staffId, leaveTypeId, year, startDate = null, endDate = null, excludeLeaveId = null }
) => {
  const yearStart = new Date(Date.UTC(year, 0, 1))
  const yearEnd = new Date(Date.UTC(year, 11, 31))
  const contractStart = startDate || yearStart
  const contractEnd = endDate || yearEnd

  const [leaveType, contract, holidays, leaves] = await Promise.all([
    client.option.findFirst({
      where: { id: leaveTypeId, category: 'LEAVE_TYPE' },
      select: { id: true, leave_behavior: true }
    }),
    getActiveStaffContract(client, { staffId, startDate: contractStart, endDate: contractEnd }),
    getHolidayDateKeys(client, yearStart, yearEnd),
    client.hrmstaffleave.findMany({
      where: {
        staff_id: staffId,
        ...(excludeLeaveId ? { NOT: { id: excludeLeaveId } } : {}),
        start_date: { lte: yearEnd },
        end_date: { gte: yearStart },
        status: { is: { category: 'LEAVE_STATUS', value: { in: ['PENDING', 'APPROVED'] } } }
      },
      select: {
        start_date: true,
        end_date: true,
        total_days: true,
        duration_type: true,
        status: { select: { value: true } },
        leave_type: { select: { leave_behavior: true } }
      }
    })
  ])

  if (!leaveType) return null

  let taken = 0
  let pending = 0

  for (const leave of leaves) {
    if (leave.leave_type.leave_behavior !== 'PAID_BALANCE') continue

    const clippedStart = leave.start_date < yearStart ? yearStart : leave.start_date
    const clippedEnd = leave.end_date > yearEnd ? yearEnd : leave.end_date

    const days =
      leave.duration_type === 'HALF_DAY' ? 0.5 : calculateLeaveWorkingDays(clippedStart, clippedEnd, holidays)

    if (leave.status.value === 'APPROVED') taken += days
    else pending += days
  }

  const allowed = contract ? contract.annual_leave_days : null

  return {
    behavior: leaveType.leave_behavior || 'PAID_BALANCE',
    contract_id: contract?.id || null,
    allowed,
    taken,
    pending,
    remaining: allowed == null ? null : Math.max(0, allowed - taken - pending)
  }
}

export const validateLeaveEntitlement = async (
  client,
  { staffId, leaveTypeId, startDate, endDate, excludeLeaveId = null, durationType = 'FULL_DAY' }
) => {
  const startYear = startDate.getUTCFullYear()
  const endYear = endDate.getUTCFullYear()

  for (let year = startYear; year <= endYear; year += 1) {
    const balance = await getLeaveBalance(client, {
      staffId,
      leaveTypeId,
      year,
      startDate,
      endDate,
      excludeLeaveId
    })

    if (!balance) return { valid: false, code: 'LEAVE_TYPE_NOT_FOUND' }
    if (!balance.contract_id) return { valid: false, code: 'ACTIVE_CONTRACT_REQUIRED' }
    if (balance.behavior !== 'PAID_BALANCE') continue

    const yearStart = new Date(Date.UTC(year, 0, 1))
    const yearEnd = new Date(Date.UTC(year, 11, 31))
    const clippedStart = startDate < yearStart ? yearStart : startDate
    const clippedEnd = endDate > yearEnd ? yearEnd : endDate
    const holidays = await getHolidayDateKeys(client, clippedStart, clippedEnd)
    const requested = durationType === 'HALF_DAY' ? 0.5 : calculateLeaveWorkingDays(clippedStart, clippedEnd, holidays)

    if (requested > balance.remaining) return { valid: false, code: 'LEAVE_BALANCE_EXCEEDED', balance, requested, year }
  }

  return { valid: true }
}
