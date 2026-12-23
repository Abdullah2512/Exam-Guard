import apiClient from '../../services/apiClient.js'

const BASE = '/incidents'

/** Invigilators get the incidents of the exams they are assigned to. */
export async function fetchIncidents(params) {
  const response = await apiClient.get(BASE, { params })
  return { items: response.data.data, meta: response.data.meta }
}

export async function fetchIncident(id) {
  const response = await apiClient.get(`${BASE}/${id}`)
  return response.data.data
}

export async function reportIncident(values) {
  const response = await apiClient.post(BASE, values)
  return response.data.data
}

export const updateIncident = (id, { status, resolutionNotes }) =>
  apiClient.patch(`${BASE}/${id}/status`, { status, resolutionNotes })
