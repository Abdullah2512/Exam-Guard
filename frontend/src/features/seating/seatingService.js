import apiClient from '../../services/apiClient.js'
import { fetchAllPages } from '../../services/fetchAllPages.js'
import { fetchRecords } from '../academic/academicService.js'
import { fetchExams } from '../exams/examService.js'
import { fetchSeats } from '../rooms/roomService.js'

const BASE = '/exam-sessions'

async function getData(path) {
  const response = await apiClient.get(path)
  return response.data.data
}

/** The API names a full room by its id, which would mean nothing to the reader. */
async function withReadableErrors(request) {
  try {
    return await request
  } catch (error) {
    if (error.code === 'ROOM_CAPACITY_EXCEEDED') {
      error.message = 'This room has reached its capacity for this exam. Reload the plan and choose another room.'
    }
    throw error
  }
}

const fetchAllocations = (examId) => getData(`${BASE}/${examId}/seat-allocations`)

/**
 * An exam with its `rooms` (each with `seats` and `allocations`) and, for those
 * who may read enrollments, `students`: everyone enrolled in its offering.
 */
export async function fetchSeatingPlan(examId, { canManage }) {
  const exam = await getData(`${BASE}/${examId}`)
  const [rooms, allocations, students] = await Promise.all([
    getData(`${BASE}/${examId}/rooms`),
    fetchAllocations(examId),
    canManage
      ? fetchAllPages((params) => fetchRecords('enrollments', params), {
          courseOfferingId: exam.courseOfferingId,
          status: 'enrolled',
        })
      : null,
  ])
  const seats = await Promise.all(rooms.map(({ roomId }) => fetchSeats(roomId)))
  return {
    ...exam,
    allocations,
    students,
    rooms: rooms.map((room, index) => ({
      ...room,
      seats: seats[index],
      allocations: allocations.filter(({ roomId }) => roomId === room.roomId),
    })),
  }
}

/** A page of the student's exams, each with their own `seat` or null. */
export async function fetchExamsWithSeat(studentUserId, params) {
  const { items, meta } = await fetchExams({ ...params, limit: 10 })
  const allocations = await Promise.all(items.map(({ id }) => fetchAllocations(id)))
  return {
    items: items.map((exam, index) => ({
      ...exam,
      // Someone who also teaches is sent every student's seat.
      seat: allocations[index].find((seat) => seat.studentUserId === studentUserId) ?? null,
    })),
    meta,
  }
}

/** Allocates all of the given { enrollmentId, roomId, seatId }, or none of them. */
export const allocateSeats = (examId, allocations) =>
  withReadableErrors(apiClient.post(`${BASE}/${examId}/seat-allocations/bulk`, { allocations }))

export const changeSeat = (examId, allocationId, { roomId, seatId }) =>
  withReadableErrors(
    apiClient.patch(`${BASE}/${examId}/seat-allocations/${allocationId}`, { roomId, seatId }),
  )

export const removeAllocation = (examId, allocationId) =>
  apiClient.delete(`${BASE}/${examId}/seat-allocations/${allocationId}`)
