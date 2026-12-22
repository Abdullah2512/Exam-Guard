const dateFormatter = new Intl.DateTimeFormat('en-GB', {
  weekday: 'short',
  day: 'numeric',
  month: 'short',
})

const numberFormatter = new Intl.NumberFormat('en-US')

/** Formats a `YYYY-MM-DDTHH:mm` local timestamp as e.g. "Mon 11 Jan". */
export function formatDate(value) {
  return dateFormatter.format(new Date(value))
}

export function formatNumber(value) {
  return numberFormatter.format(value)
}
