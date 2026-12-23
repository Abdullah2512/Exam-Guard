import { checkDayOrder, endOfDay, startOfDay } from '../../lib/dayRange.js'
import apiClient from '../../services/apiClient.js'

/** `search` matches part of the action, `from` and `to` are days. Newest first. */
export async function fetchAuditLogs({ search, from, to, ...filters }) {
  const problem = checkDayOrder(from, to)
  if (problem) throw new Error(`The last day is before the first day. ${problem}`)

  const response = await apiClient.get('/audit-logs', {
    params: {
      ...filters,
      // Actions are stored as codes, so "login failed" has to become "login_failed".
      action: search?.replace(/\s+/g, '_'),
      from: from && startOfDay(from),
      to: to && endOfDay(to),
    },
  })
  return { items: response.data.data, meta: response.data.meta }
}

export async function fetchAuditLog(id) {
  const response = await apiClient.get(`/audit-logs/${id}`)
  return response.data.data
}
