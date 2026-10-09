const DAY_MS = 86_400_000
const DATE_INPUT_PATTERN = /^\d{4}-\d{2}-\d{2}$/

const startOfToday = () => {
  const now = new Date()

  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()))
}

const inputDateStart = value => {
  if (!DATE_INPUT_PATTERN.test(value || '')) return null

  const [year, month, day] = value.split('-').map(Number)
  const date = new Date(Date.UTC(year, month - 1, day))

  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day ? date : null
}

const customDateRange = (startValue, endValue) => {
  const start = inputDateStart(startValue)
  const end = inputDateStart(endValue)

  if (!start && !end) return undefined

  return {
    ...(start && { gte: start }),
    ...(end && { lt: new Date(end.getTime() + DAY_MS) })
  }
}

export const getCrmDateRange = (dateRange = 'ALL', startDate = '', endDate = '') => {
  const today = startOfToday()

  if (dateRange === 'TODAY') return { gte: today, lt: new Date(today.getTime() + DAY_MS) }
  if (dateRange === 'LAST_7_DAYS') return { gte: new Date(today.getTime() - 6 * DAY_MS), lt: new Date(today.getTime() + DAY_MS) }
  if (dateRange === 'LAST_30_DAYS') return { gte: new Date(today.getTime() - 29 * DAY_MS), lt: new Date(today.getTime() + DAY_MS) }
  if (dateRange === 'CUSTOM') return customDateRange(startDate, endDate)
  if (dateRange === 'ALL') return undefined

  const [legacyStart, legacyEnd] = dateRange.split(',')

  return customDateRange(legacyStart, legacyEnd || legacyStart)
}
