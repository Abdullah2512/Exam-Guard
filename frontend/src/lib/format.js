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

export function formatTime(value) {
  return timeFormatter.format(new Date(value))
}

export function formatNumber(value) {
  return numberFormatter.format(value)
}
