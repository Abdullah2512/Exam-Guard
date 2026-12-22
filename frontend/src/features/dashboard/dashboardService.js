import apiClient from '../../services/apiClient.js'

/**
 * GET /dashboards/me returns { role, kpis, unreadNotifications } plus, by role:
 * administrator: usersByStatus, recentActivity; exam_coordinator:
 * upcomingSessions; invigilator: upcomingDuties; student: upcomingExams.
 * `kpis` and the upcoming lists use the database's snake_case names.
 */
export async function fetchMyDashboard() {
  const response = await apiClient.get('/dashboards/me')
  return response.data.data
}

export async function fetchLatestNotifications() {
  const response = await apiClient.get('/notifications', { params: { limit: 5 } })
  return response.data.data
}
