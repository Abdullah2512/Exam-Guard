export const SEATING_PATH = '/seating'
export const ROOMS_PATH = `${SEATING_PATH}/rooms`

export const getRoomPath = (id) => `${ROOMS_PATH}/${id}`

export const ROOM_STATUSES = [
  { value: 'active', label: 'Active' },
  { value: 'inactive', label: 'Inactive' },
]

// Limits from backend/utils/examOpsValidators.js.
const MAX_CAPACITY = 10000
const MAX_SEATS_PER_REQUEST = 500
const MAX_ROW_LABEL = 16

const wholeNumber = (max) => (value) => {
  const number = Number(value)
  return Number.isInteger(number) && number >= 1 && number <= max
    ? undefined
    : `Enter a whole number from 1 to ${max.toLocaleString('en-US')}.`
}

export const roomFields = [
  {
    name: 'roomCode',
    label: 'Room code',
    required: true,
    maxLength: 32,
    hint: 'A short code used once, such as H-101. It is saved in capitals.',
  },
  { name: 'name', label: 'Name', required: true, maxLength: 150 },
  { name: 'building', label: 'Building', maxLength: 100 },
  {
    name: 'capacity',
    label: 'Capacity',
    type: 'number',
    required: true,
    hint: 'The most students the room may hold in one exam.',
    validate: wholeNumber(MAX_CAPACITY),
    inputProps: { min: 1, max: MAX_CAPACITY, step: 1 },
  },
]

export const seatFields = [
  {
    name: 'seatCode',
    label: 'Seat code',
    required: true,
    maxLength: 32,
    hint: 'It must be used only once in this room.',
  },
  { name: 'rowLabel', label: 'Row', maxLength: MAX_ROW_LABEL },
  {
    name: 'seatNumber',
    label: 'Seat number',
    type: 'number',
    validate: wholeNumber(MAX_CAPACITY),
    inputProps: { min: 1, step: 1 },
  },
]

/** "A-C, F" gives A, B, C and F. */
function parseRows(text) {
  const rows = text
    .toUpperCase()
    .split(',')
    .map((part) => part.trim())
    .filter(Boolean)
    .flatMap((part) => {
      const range = /^([A-Z])\s*-\s*([A-Z])$/.exec(part)
      if (!range) return [part]
      const [from, to] = [range[1].charCodeAt(0), range[2].charCodeAt(0)]
      return Array.from({ length: Math.max(0, to - from + 1) }, (_, i) =>
        String.fromCharCode(from + i),
      )
    })
  return [...new Set(rows)]
}

/** The seats the bulk form describes, coded like A-01. */
export function planSeats({ rows, seatsPerRow }) {
  const count = Number(seatsPerRow)
  if (!Number.isInteger(count) || count < 1 || count > MAX_SEATS_PER_REQUEST) return []
  return parseRows(rows).flatMap((rowLabel) =>
    Array.from({ length: count }, (_, index) => ({
      seatCode: `${rowLabel}-${String(index + 1).padStart(2, '0')}`,
      rowLabel,
      seatNumber: index + 1,
    })),
  )
}

const countSeats = (count) => `${count} ${count === 1 ? 'seat' : 'seats'}`

/** Fields for adding rows of seats; ones the room already has are left out. */
export function getBulkSeatFields(existingSeats) {
  const isNew = getNewSeatTest(existingSeats)
  return [
    {
      name: 'rows',
      label: 'Rows',
      required: true,
      maxLength: 200,
      hint: 'For example A-F, or A, B, C.',
      validate(value, values) {
        const rows = parseRows(value)
        if (rows.length === 0) return 'Enter rows such as A-F, or A, B, C.'
        if (rows.some((row) => row.length > MAX_ROW_LABEL)) {
          return `Use ${MAX_ROW_LABEL} characters or fewer for each row.`
        }
        const seats = planSeats(values)
        return seats.length > 0 && !seats.some(isNew)
          ? 'The room already has all of these seats.'
          : undefined
      },
    },
    {
      name: 'seatsPerRow',
      label: 'Seats in each row',
      type: 'number',
      required: true,
      inputProps: { min: 1, max: MAX_SEATS_PER_REQUEST, step: 1 },
      hint(values) {
        const seats = planSeats(values)
        const added = seats.filter(isNew)
        if (seats.length === 0) return undefined
        if (added.length === 0) return 'The room already has all of these seats.'
        const skipped = seats.length - added.length
        return `Adds ${countSeats(added.length)}, ${added[0].seatCode} to ${added.at(-1).seatCode}.${
          skipped > 0 ? ` Leaves out ${countSeats(skipped)} the room already has.` : ''
        }`
      },
      validate(value, values) {
        const invalid = wholeNumber(MAX_SEATS_PER_REQUEST)(value)
        if (invalid) return invalid
        const added = planSeats(values).filter(isNew)
        return added.length > MAX_SEATS_PER_REQUEST
          ? `Add at most ${MAX_SEATS_PER_REQUEST} seats at a time.`
          : undefined
      },
    },
  ]
}

export function getNewSeatTest(existingSeats) {
  const codes = new Set(existingSeats.map(({ seatCode }) => seatCode))
  return ({ seatCode }) => !codes.has(seatCode)
}
