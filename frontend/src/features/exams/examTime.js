import { formatDate, formatTime } from '../../lib/format.js'

const pad = (number) => String(number).padStart(2, '0')

const toDatePart = (date) =>
  `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
const toTimePart = (date) => `${pad(date.getHours())}:${pad(date.getMinutes())}`

/** Splits an exam's times into form values, in the viewer's time zone. */
export function toTimeValues({ startsAt, endsAt }) {
  const start = new Date(startsAt)
  const end = new Date(endsAt)
  const date = toDatePart(start)
  const endDate = toDatePart(end)
  return {
    date,
    startTime: toTimePart(start),
    endTime: toTimePart(end),
    endDate: endDate === date ? '' : endDate,
  }
}

const toDate = (date, time) => (date && time ? new Date(`${date}T${time}`) : null)

/** The reverse: { start, end } dates, each null until its form values are filled in. */
export const fromTimeValues = ({ date, startTime, endTime, endDate }) => ({
  start: toDate(date, startTime),
  end: toDate(endDate || date, endTime),
})

/** E.g. "2 hours 30 minutes". */
export function formatDuration(startsAt, endsAt) {
  const total = Math.round((new Date(endsAt) - new Date(startsAt)) / 60000)
  const units = [
    [Math.floor(total / 60), 'hour'],
    [total % 60, 'minute'],
  ]
  return units
    .filter(([count]) => count > 0)
    .map(([count, unit]) => `${count} ${unit}${count === 1 ? '' : 's'}`)
    .join(' ')
}

/** E.g. "09:00 to 12:00", naming the end date of an exam that runs past midnight. */
export function formatTimeRange(startsAt, endsAt) {
  const range = `${formatTime(startsAt)} to ${formatTime(endsAt)}`
  return formatDate(startsAt) === formatDate(endsAt) ? range : `${range}, ${formatDate(endsAt)}`
}
