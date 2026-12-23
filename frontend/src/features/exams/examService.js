import { formatDateTime } from '../../lib/format.js'
import apiClient from '../../services/apiClient.js'
import { getExamAccess } from './examRules.js'

const BASE = '/exam-sessions'
const ISO_TIMESTAMP = /\d{4}-\d{2}-\d{2}T[\d:.]+Z/g

async function getData(path) {
  const response = await apiClient.get(path)
  return response.data.data
}

/** Clash messages quote UTC timestamps; show them in the viewer's time instead. */
async function withLocalTimes(request) {
  try {
    return await request
  } catch (error) {
    error.message = error.message.replace(ISO_TIMESTAMP, formatDateTime)
    throw error
  }
}

export async function fetchExams(params) {
  const response = await apiClient.get(BASE, { params })
  return { items: response.data.data, meta: response.data.meta }
}

/**
 * An exam with its `rooms` and, where the user's roles allow, `invigilators`
 * and `history`. For someone who is only a student, `seat` is theirs or null.
 */
export async function fetchExam(id, user) {
  const { canManage, isStaff, canSeeInvigilators } = getExamAccess(user)
  const path = `${BASE}/${id}`
  const [exam, rooms, invigilators, history, seats] = await Promise.all([
    getData(path),
    getData(`${path}/rooms`),
    canSeeInvigilators ? getData(`${path}/invigilators`) : null,
    canManage ? getData(`${path}/history`) : null,
    isStaff ? null : getData(`${path}/seat-allocations`),
  ])
  return {
    ...exam,
    rooms: rooms.map((room) => ({ ...room, id: room.roomId })),
    invigilators,
    history,
    seat: seats?.[0] ?? null,
  }
}

export async function createExam(values) {
  const response = await withLocalTimes(apiClient.post(BASE, values))
  return response.data.data
}

export const updateExam = (id, changes) => withLocalTimes(apiClient.patch(`${BASE}/${id}`, changes))

export const assignRoom = (id, { roomId, reason }) =>
  apiClient.post(`${BASE}/${id}/rooms`, { roomId, reason })

export const removeRoom = (id, roomId) => apiClient.delete(`${BASE}/${id}/rooms/${roomId}`)
