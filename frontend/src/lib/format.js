const dateFormatter = new Intl.DateTimeFormat('en-GB', {
  weekday: 'short',
  day: 'numeric',
  month: 'short',
})

const timeFormatter = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit' })

const numberFormatter = new Intl.NumberFormat('en-US')

/** Formats an ISO timestamp in the viewer's time zone, e.g. "Mon 11 Jan". */
export function formatDate(value) {
  return dateFormatter.format(new Date(value))
}

const dayFormatter = new Intl.DateTimeFormat('en-GB', {
  weekday: 'short',
  day: 'numeric',
  month: 'short',
  year: 'numeric',
})

/** Like formatDate, for lists that span years, e.g. "Mon, 11 Jan 2027". */
export function formatDay(value) {
  return dayFormatter.format(new Date(value))
}

/** Shows a code from the API as words, e.g. "under_review" as "Under review". */
export function formatCode(code) {
  const words = code.replaceAll('_', ' ')
  return words.charAt(0).toUpperCase() + words.slice(1)
}

export function formatTime(value) {
  return timeFormatter.format(new Date(value))
}

export function formatNumber(value) {
  return numberFormatter.format(value)
}

const fullDateFormatter = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC',
})

const dateTimeFormatter = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
})

const HALF_DAY = 12 * 60 * 60 * 1000

/**
 * Turns a date-only API value into "YYYY-MM-DD", or '' when there is none.
 * The API sends these as midnight in the server's time zone, so 1 Sep can
 * arrive as "2026-08-31T19:00:00.000Z". Moving to midday finds the right day.
 */
export function toDateInputValue(value) {
  if (!value) return ''
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return value
  return new Date(Date.parse(value) + HALF_DAY).toISOString().slice(0, 10)
}

/** Formats a date-only API value, e.g. "1 Sep 2026". */
export function formatCalendarDate(value) {
  return value ? fullDateFormatter.format(new Date(toDateInputValue(value))) : 'Not set'
}

export function formatDateTime(value) {
  return value ? dateTimeFormatter.format(new Date(value)) : 'Never'
}
