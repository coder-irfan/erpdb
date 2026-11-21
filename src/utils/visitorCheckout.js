const startOfLocalDay = value => {
  const date = new Date(value)

  if (Number.isNaN(date.getTime())) return null

  return new Date(date.getFullYear(), date.getMonth(), date.getDate())
}

export const isVisitorCheckoutOverdue = visitor => {
  if (visitor?.status !== 'CHECKED_IN' || visitor?.check_out_time) return false

  const checkInDay = startOfLocalDay(visitor.visited_at)
  const today = startOfLocalDay(new Date())

  return Boolean(checkInDay && today && checkInDay < today)
}

export const toLocalDateTimeValue = value => {
  const date = new Date(value)

  if (Number.isNaN(date.getTime())) return ''

  const pad = part => String(part).padStart(2, '0')

  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(
    date.getMinutes()
  )}`
}
