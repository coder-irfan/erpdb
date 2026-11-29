import 'server-only'

import { toUtcDateOnly } from '@/utils/utcDate'

/**
 * Operational access is intentionally independent from a signed employment
 * contract. A staff member can begin approved work on their join date while
 * HR completes their formal contract. Payroll keeps its separate contract
 * coverage checks.
 */
export const activeStaffWorkWhere = ({ startDate, endDate = startDate } = {}) => {
  const rangeStart = startDate ? toUtcDateOnly(startDate) : null
  const rangeEnd = endDate ? toUtcDateOnly(endDate) : rangeStart

  return {
    status: 'ACTIVE',
    ...(rangeEnd && { join_date: { lte: rangeEnd } }),
    ...(rangeStart && { OR: [{ termination_date: null }, { termination_date: { gte: rangeStart } }] })
  }
}

export const activeStaffWorkRelation = range => ({ is: activeStaffWorkWhere(range) })

export const hasActiveStaffWorkEligibility = async (client, { staffId, startDate, endDate = startDate }) =>
  Boolean(
    await client.hrmstaff.findFirst({
      where: { id: staffId, ...activeStaffWorkWhere({ startDate, endDate }) },
      select: { id: true }
    })
  )
