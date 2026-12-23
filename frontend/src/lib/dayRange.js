/** ISO start and end of a "YYYY-MM-DD" day in the viewer's time zone, or undefined if it is no date. */
function toIso(day, time) {
  const date = new Date(`${day}T${time}`)
  return Number.isNaN(date.getTime()) ? undefined : date.toISOString()
}

export const startOfDay = (day) => toIso(day, '00:00:00')
export const endOfDay = (day) => toIso(day, '23:59:59.999')

/** A message when both days are set and out of order. */
export const checkDayOrder = (from, to) =>
  from && to && to < from ? 'Choose a day on or after the first one.' : undefined
