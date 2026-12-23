import { SEATING_PATH } from '../rooms/roomRules.js'

export const getSeatingPath = (examId) => `${SEATING_PATH}/${examId}`

export const getSeatingPrintPath = (examId) => `${getSeatingPath(examId)}/print`

const MAX_ALLOCATIONS = 500 // The most the API accepts in one request.

export const getStudentName = ({ givenName, familyName }) => `${givenName} ${familyName}`

const byStudentNumber = (a, b) =>
  a.studentNumber.localeCompare(b.studentNumber, undefined, { numeric: true })

/** Enrolled students without a seat, by student number. */
export function getUnseated({ students, allocations }) {
  const seated = new Set(allocations.map(({ enrollmentId }) => enrollmentId))
  return students.filter(({ id }) => !seated.has(id)).sort(byStudentNumber)
}

const getFreeSeats = ({ seats, allocations }) => {
  const taken = new Set(allocations.map(({ seatId }) => seatId))
  return seats.filter(({ id }) => !taken.has(id))
}

const getSpace = ({ capacity, allocations }) => Math.max(0, capacity - allocations.length)

/** How many more students the exam's rooms can take. */
export const countOpenSeats = (rooms) =>
  rooms.reduce((sum, room) => sum + Math.min(getFreeSeats(room).length, getSpace(room)), 0)

/**
 * A lookup of the free seats, for a RecordPicker. Moving within `currentRoomId`
 * works even when that room is full, as the student's own seat becomes free.
 */
export function createSeatLookup(rooms, currentRoomId) {
  const options = rooms
    .filter((room) => getSpace(room) > 0 || room.roomId === currentRoomId)
    .flatMap((room) =>
      getFreeSeats(room).map(({ id, seatCode }) => ({ id, seatCode, roomCode: room.roomCode })),
    )
  return {
    async fetchPage({ search = '', limit }) {
      const words = search.toLowerCase().split(/\s+/)
      const matches = options.filter(({ seatCode, roomCode }) => {
        const text = `${seatCode} ${roomCode}`.toLowerCase()
        return words.every((word) => text.includes(word))
      })
      return { items: matches.slice(0, limit), meta: { total: matches.length } }
    },
    fetchOne: async (id) => options.find((option) => option.id === id),
    toOption: ({ id, seatCode, roomCode }) => ({ id, label: `${seatCode}, room ${roomCode}` }),
  }
}

export function getSeat(rooms, seatId) {
  const { roomId } = rooms.find(({ seats }) => seats.some(({ id }) => id === seatId))
  return { roomId, seatId }
}

function shuffle(items) {
  const result = [...items]
  for (let i = result.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[result[i], result[j]] = [result[j], result[i]]
  }
  return result
}

export const SEATING_ORDERS = [
  { value: 'number', label: 'By student number' },
  { value: 'random', label: 'At random' },
]

/** Fills the free seats room by room with the students who have none. */
export function planAllocations(plan, order) {
  const unseated = getUnseated(plan)
  const students = order === 'random' ? shuffle(unseated) : unseated
  const seats = plan.rooms.flatMap((room) =>
    getFreeSeats(room)
      .slice(0, getSpace(room))
      .map(({ id }) => ({ roomId: room.roomId, roomCode: room.roomCode, seatId: id })),
  )
  const count = Math.min(students.length, seats.length, MAX_ALLOCATIONS)
  return seats.slice(0, count).map((seat, index) => ({ ...seat, enrollmentId: students[index].id }))
}

const countStudents = (count) => `${count} ${count === 1 ? 'student' : 'students'}`

/** What planAllocations will do, in words. The order does not change the counts. */
export function describeAllocations(plan) {
  const planned = planAllocations(plan, 'number')
  const parts = plan.rooms
    .map((room) => [room.roomCode, planned.filter(({ roomId }) => roomId === room.roomId).length])
    .filter(([, count]) => count > 0)
    .map(([roomCode, count]) => `${count} in ${roomCode}`)
  const left = getUnseated(plan).length - planned.length
  return [
    `Seats ${countStudents(planned.length)}: ${parts.join(', ')}.`,
    left > 0
      ? `${countStudents(left)} will still need a seat${
          planned.length === MAX_ALLOCATIONS
            ? `, as ${MAX_ALLOCATIONS} can be seated at a time.`
            : ', as the rooms have no more space.'
        }`
      : null,
    'Seats already allocated stay as they are.',
  ]
    .filter(Boolean)
    .join(' ')
}
