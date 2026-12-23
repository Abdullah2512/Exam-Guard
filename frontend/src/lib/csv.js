/** Splits CSV text into rows of trimmed values. Finds out whether , ; or tab separates them. */
export function parseCsv(text) {
  const content = text.replace(/^\ufeff/, '')
  const firstLine = content.split(/\r?\n/, 1)[0]
  const separator = [',', ';', '\t'].reduce((best, candidate) =>
    firstLine.split(candidate).length > firstLine.split(best).length ? candidate : best,
  )

  const rows = [[]]
  let value = ''
  let isQuoted = false
  const endValue = () => {
    rows.at(-1).push(value.trim())
    value = ''
  }
  for (let i = 0; i < content.length; i += 1) {
    const character = content[i]
    if (isQuoted) {
      if (character !== '"') value += character
      else if (content[i + 1] === '"') {
        value += '"'
        i += 1
      } else isQuoted = false
    } else if (character === '"') isQuoted = true
    else if (character === separator) endValue()
    else if (character === '\n') {
      endValue()
      rows.push([])
    } else value += character
  }
  endValue()
  return rows.filter((row) => row.some(Boolean))
}

function toCell(value) {
  // Excel would run a value that starts like a formula.
  const text = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value
  return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text
}

export const toCsv = (rows) => rows.map((row) => row.map(toCell).join(',')).join('\r\n')

export function downloadCsv(content, fileName) {
  // The byte order mark makes Excel read the file as UTF-8.
  const url = URL.createObjectURL(new Blob(['\ufeff', content], { type: 'text/csv;charset=utf-8' }))
  const link = document.createElement('a')
  link.href = url
  link.download = fileName
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
