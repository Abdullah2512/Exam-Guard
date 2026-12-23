/** Checks marks typed as text by the API's rules. Returns a message if refused. */
export function validateMarks(text) {
  if (!/^\d+(\.\d{1,2})?$/.test(text.trim())) {
    return 'Enter a number with at most two decimal places.'
  }
  const marks = Number(text)
  if (marks <= 0 || marks > 999999.99) return 'Enter marks between 0.01 and 999,999.99.'
  // The API's own two-decimals check rounds in floating point, so it refuses
  // some valid values, such as 1.1, with a message that would mislead.
  if (Math.round(marks * 100) !== marks * 100) {
    return `The server does not accept ${text.trim()}. Use a nearby value ending in .25, .5 or .75.`
  }
  return undefined
}
