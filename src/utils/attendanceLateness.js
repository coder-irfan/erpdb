const timeToMinutes = value => {
  const match = String(value || '').match(/^(\d{1,2}):(\d{2})/)

  if (!match) return null

  const hours = Number(match[1])
  const minutes = Number(match[2])

  return hours >= 0 && hours <= 23 && minutes >= 0 && minutes <= 59 ? hours * 60 + minutes : null
}

export const getAttendanceLateMinutes = (checkInTime, scheduledStartTime) => {
  const checkIn = timeToMinutes(checkInTime)
  const scheduledStart = timeToMinutes(scheduledStartTime)

  if (checkIn === null || scheduledStart === null) return null

  return Math.max(0, checkIn - scheduledStart)
}

export const formatAttendanceLateness = (checkInTime, scheduledStartTime, labels = {}) => {
  const lateMinutes = getAttendanceLateMinutes(checkInTime, scheduledStartTime)

  if (lateMinutes === null) return '—'
  if (lateMinutes === 0) return labels.onTime || 'On time'

  if (lateMinutes < 60)
    return (labels.minutes || '{count} min late').replace('{count}', String(lateMinutes))

  const hours = Math.floor(lateMinutes / 60)
  const minutes = lateMinutes % 60

  return (labels.hoursMinutes || '{hours} hr {minutes} min late')
    .replace('{hours}', String(hours))
    .replace('{minutes}', String(minutes))
}
