import apiClient from '../../services/apiClient.js'

const BASE = '/academics'

/** Tables and lists key rows by `id`; profiles and assignments use a user id. */
const withId = (record) => ({ ...record, id: record.id ?? record.userId ?? record.instructorUserId })

async function getData(path) {
  const response = await apiClient.get(`${BASE}/${path}`)
  return response.data.data
}

/** Lists resolve to { items, meta: { page, limit, total, totalPages } }. */
export async function fetchRecords(resource, params) {
  const response = await apiClient.get(`${BASE}/${resource}`, { params })
  return { items: response.data.data.map(withId), meta: response.data.meta }
}

export const fetchRecord = (resource, id) => getData(`${resource}/${id}`)

export async function createRecord(resource, values) {
  const response = await apiClient.post(`${BASE}/${resource}`, values)
  return response.data.data
}

export async function updateRecord(resource, id, changes) {
  await apiClient.patch(`${BASE}/${resource}/${id}`, changes)
}

/**
 * What DELETE does depends on the resource: departments, programs and courses
 * become inactive, terms and offerings cancelled, enrollments withdrawn.
 * Sections, profiles, course links and instructor assignments are removed.
 */
export async function endRecord(resource, id) {
  await apiClient.delete(`${BASE}/${resource}/${id}`)
}

export const fetchProgramCourses = (programId) => getData(`programs/${programId}/courses`)
export const fetchCoursePrograms = (courseId) => getData(`courses/${courseId}/programs`)

export async function fetchOfferingInstructors(offeringId) {
  const instructors = await getData(`course-offerings/${offeringId}/instructors`)
  return instructors.map(withId)
}

export const fetchMyEnrollments = (params) => fetchRecords('enrollments/me', params)

/** Resolves to null for a student who has no student profile yet. */
export async function fetchMyStudentProfile() {
  try {
    return await getData('student-profiles/me')
  } catch (error) {
    if (error.code === 'STUDENT_PROFILE_NOT_FOUND') return null
    throw error
  }
}
