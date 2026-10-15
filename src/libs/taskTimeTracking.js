import 'server-only'

import { Prisma } from '@prisma/client'

import { WORK_ATTENDANCE_STATUS_VALUES } from '@/data/systemStatuses'

// Task actual hours always come from source records. This avoids totals drifting
// when a direct task log or an HRM timesheet is corrected later.
export const syncTaskActualHours = async (transaction, taskIds) => {
  const ids = [...new Set((taskIds || []).filter(Boolean))]

  if (ids.length === 0) return new Map()

  const [directLogs, attendanceLogs] = await Promise.all([
    transaction.tasktimesheet.groupBy({
      by: ['task_id'],
      where: { task_id: { in: ids }, is_reversed: false },
      _sum: { worked_hours: true }
    }),
    transaction.hrmstafftimesheet.groupBy({
      by: ['task_id'],
      where: {
        task_id: { in: ids },
        status: { in: WORK_ATTENDANCE_STATUS_VALUES },
        hours_worked: { not: null }
      },
      _sum: { hours_worked: true }
    })
  ])

  const totals = new Map(ids.map(id => [id, new Prisma.Decimal(0)]))

  for (const row of [...directLogs, ...attendanceLogs]) {
    const hours = row._sum.worked_hours || row._sum.hours_worked || new Prisma.Decimal(0)

    totals.set(row.task_id, (totals.get(row.task_id) || new Prisma.Decimal(0)).plus(hours))
  }

  await Promise.all(
    ids.map(taskId => transaction.task.update({ where: { id: taskId }, data: { actual_hours: totals.get(taskId) } }))
  )

  return totals
}
