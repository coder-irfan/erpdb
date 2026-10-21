import 'server-only'

import { Prisma } from '@prisma/client'

import { WORK_ATTENDANCE_STATUS_VALUES } from '@/data/systemStatuses'

// Task actual hours always come from source records. This avoids totals drifting
// when a direct task log or an HRM timesheet is corrected later.
export const syncTaskActualHours = async (transaction, taskIds) => {
  const ids = [...new Set((taskIds || []).filter(Boolean))]

  if (ids.length === 0) return new Map()

  const [directLogs, attendanceLogs] = await Promise.all([
    transaction.tasktimesheet.findMany({
      where: { task_id: { in: ids }, is_reversed: false },
      select: { task_id: true, staff_id: true, work_date: true, worked_hours: true }
    }),
    transaction.hrmstafftimesheet.findMany({
      where: {
        task_id: { in: ids },
        status: { in: WORK_ATTENDANCE_STATUS_VALUES },
        hours_worked: { not: null }
      },
      select: { task_id: true, staff_id: true, date: true, hours_worked: true }
    })
  ])

  const totals = new Map(ids.map(id => [id, new Prisma.Decimal(0)]))
  const attendanceKeys = new Set()
  const sourceKey = (taskId, staffId, date) => `${taskId}:${staffId}:${date?.toISOString?.().slice(0, 10) || ''}`

  for (const row of attendanceLogs) {
    const key = sourceKey(row.task_id, row.staff_id, row.date)

    attendanceKeys.add(key)
    const hours = row.hours_worked || new Prisma.Decimal(0)

    totals.set(row.task_id, (totals.get(row.task_id) || new Prisma.Decimal(0)).plus(hours))
  }

  // An approved HRM timesheet is the authoritative source for the same staff/day/task.
  // Ignore its matching direct logs so corrections cannot inflate actual hours.
  for (const row of directLogs) {
    if (attendanceKeys.has(sourceKey(row.task_id, row.staff_id, row.work_date))) continue
    const hours = row.worked_hours || new Prisma.Decimal(0)

    totals.set(row.task_id, (totals.get(row.task_id) || new Prisma.Decimal(0)).plus(hours))
  }

  await Promise.all(
    ids.map(taskId => transaction.task.update({ where: { id: taskId }, data: { actual_hours: totals.get(taskId) } }))
  )

  return totals
}
