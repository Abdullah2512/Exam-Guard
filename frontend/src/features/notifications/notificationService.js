import apiClient from '../../services/apiClient.js'

const BASE = '/notifications'

// Allowed values from backend/utils/systemValidators.js.
export const NOTIFICATION_TYPES = [
  { value: 'exam_schedule', label: 'Exam schedule' },
  { value: 'room_change', label: 'Room change' },
  { value: 'seating', label: 'Seating' },
  { value: 'assignment', label: 'Assignment' },
  { value: 'moderation', label: 'Moderation' },
  { value: 'result_publication', label: 'Result publication' },
  { value: 'rechecking', label: 'Rechecking' },
]

/** The signed-in user's own notifications, newest first. */
export async function fetchNotifications(params) {
  const response = await apiClient.get(BASE, { params })
  return { items: response.data.data, meta: response.data.meta }
}

export async function fetchUnreadCount() {
  const response = await apiClient.get(`${BASE}/unread-count`)
  return response.data.data.unreadCount
}

export const markRead = (id) => apiClient.patch(`${BASE}/${id}/read`)

/** Resolves to how many were unread. */
export async function markAllRead() {
  const response = await apiClient.patch(`${BASE}/read-all`)
  return response.data.data.markedCount
}
