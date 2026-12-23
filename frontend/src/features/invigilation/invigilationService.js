import apiClient from '../../services/apiClient.js'
import { fetchAllPages } from '../../services/fetchAllPages.js'

const BASE = '/exam-sessions'

async function getData(path) {
  const response = await apiClient.get(path)
  return response.data.data
}

/** Everyone who can be given a duty. */
export async function fetchInvigilators(params) {
  const response = await apiClient.get(`${BASE}/invigilators`, { params })
  return { items: response.data.data, meta: response.data.meta }
}

export const fetchExamInvigilators = (examId) => getData(`${BASE}/${examId}/invigilators`)

export async function fetchExamDuties(examId) {
  const [exam, rooms, invigilators] = await Promise.all([
    getData(`${BASE}/${examId}`),
    getData(`${BASE}/${examId}/rooms`),
    fetchExamInvigilators(examId),
  ])
  return {
    ...exam,
    rooms: rooms.map((room) => ({
      ...room,
      invigilators: invigilators.filter(({ roomId }) => roomId === room.roomId),
    })),
  }
}

/** All of the signed-in invigilator's duties, earliest exam first. */
export const fetchMyDuties = () =>
  fetchAllPages(async (params) => {
    const response = await apiClient.get(`${BASE}/my-assignments`, { params })
    return { items: response.data.data, meta: response.data.meta }
  })

export const assignInvigilator = (examId, { roomId, invigilatorUserId }) =>
  apiClient.post(`${BASE}/${examId}/invigilators`, { roomId, invigilatorUserId })

export const updateDuty = (assignmentId, assignmentStatus) =>
  apiClient.patch(`${BASE}/invigilator-assignments/${assignmentId}`, { assignmentStatus })
