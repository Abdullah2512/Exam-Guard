import apiClient from '../../services/apiClient.js'
import { fetchAllPages } from '../../services/fetchAllPages.js'
import { fetchRecords } from '../academic/academicService.js'

const getPath = (examId, rest = '') => `/exam-sessions/${examId}${rest}`
const MAX_RECORDS = 500 // The most the API accepts in one request.

async function getData(path) {
  const response = await apiClient.get(path)
  return response.data.data
}

async function fetchMarked(examId, params) {
  const response = await apiClient.get(getPath(examId, '/attendance'), { params })
  return { items: response.data.data, meta: response.data.meta }
}

const byRoomAndSeat = (a, b) =>
  (a.roomCode ?? '~').localeCompare(b.roomCode ?? '~') ||
  (a.seatCode ?? '').localeCompare(b.seatCode ?? '', undefined, { numeric: true }) ||
  a.studentNumber.localeCompare(b.studentNumber, undefined, { numeric: true })

/**
 * An exam's `students`: { id: enrollment id, studentNumber, studentName, roomId,
 * roomCode, seatCode, attendance or null }. Invigilators may not read
 * enrollments, so for them these are the students who have a seat.
 */
export async function fetchExamStudents(examId, { canManage }) {
  const exam = await getData(getPath(examId))
  const [allocations, marked, enrollments] = await Promise.all([
    getData(getPath(examId, '/seat-allocations')),
    fetchAllPages((params) => fetchMarked(examId, params)),
    canManage
      ? fetchAllPages((params) => fetchRecords('enrollments', params), {
          courseOfferingId: exam.courseOfferingId,
          status: 'enrolled',
        })
      : [],
  ])

  const students = new Map()
  const add = (id, details) => students.set(id, { ...students.get(id), id, ...details })
  for (const { id, studentNumber, givenName, familyName } of enrollments) {
    add(id, { studentNumber, studentName: `${givenName} ${familyName}` })
  }
  for (const { enrollmentId, studentNumber, studentName, roomId, roomCode, seatCode } of allocations) {
    add(enrollmentId, { studentNumber, studentName, roomId, roomCode, seatCode })
  }
  for (const record of marked) {
    const { enrollmentId, studentNumber, studentName } = record
    add(enrollmentId, { studentNumber, studentName, attendance: record })
  }
  return { ...exam, students: [...students.values()].sort(byRoomAndSeat) }
}

/** records: { enrollmentId, attendanceStatus, notes }. Trying again after a failure is safe. */
export async function saveAttendance(examId, records) {
  for (let start = 0; start < records.length; start += MAX_RECORDS) {
    await apiClient.post(getPath(examId, '/attendance/bulk'), {
      records: records.slice(start, start + MAX_RECORDS),
    })
  }
}
