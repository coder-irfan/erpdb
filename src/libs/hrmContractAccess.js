import 'server-only'

import { toUtcDateOnly } from '@/utils/utcDate'

const activeContractWhere = ({ staffId, startDate, endDate = startDate }) => {
  const rangeStart = toUtcDateOnly(startDate)
  const rangeEnd = toUtcDateOnly(endDate)

  return {
    staff_id: staffId,
    status: { is: { category: 'CONTRACT_STATUS', value: 'ACTIVE' } },
    start_date: { lte: rangeStart },
    OR: [{ end_date: null }, { end_date: { gte: rangeEnd } }]
  }
}

export const hasActiveStaffContract = async (client, { staffId, startDate, endDate = startDate }) =>
  Boolean(
    await client.hrmstaffcontract.findFirst({
      where: activeContractWhere({ staffId, startDate, endDate }),
      select: { id: true }
    })
  )

export const getActiveStaffContract = (client, { staffId, startDate, endDate = startDate }) =>
  client.hrmstaffcontract.findFirst({
    where: activeContractWhere({ staffId, startDate, endDate }),
    select: { id: true, annual_leave_days: true, start_date: true, end_date: true }
  })

export const activeStaffContractWhere = ({ startDate, endDate = startDate }) => {
  const rangeStart = toUtcDateOnly(startDate)
  const rangeEnd = toUtcDateOnly(endDate)

  return {
    status: { is: { category: 'CONTRACT_STATUS', value: 'ACTIVE' } },
    start_date: { lte: rangeStart },
    OR: [{ end_date: null }, { end_date: { gte: rangeEnd } }]
  }
}

export const activeStaffContractRelation = range => ({ some: activeStaffContractWhere(range) })
