import apiClient from '../../services/apiClient.js'

/** Resolves to { items, meta: { page, limit, total, totalPages } }. */
export async function fetchUsers(params) {
  const response = await apiClient.get('/users', { params })
  return { items: response.data.data, meta: response.data.meta }
}

export async function fetchUser(userId) {
  const response = await apiClient.get(`/users/${userId}`)
  return response.data.data
}

export async function createUser(values) {
  const response = await apiClient.post('/users', values)
  return response.data.data
}

export async function updateUser(userId, changes) {
  await apiClient.patch(`/users/${userId}`, changes)
}

/** Replaces all of the user's roles with the given ones. */
export async function replaceUserRoles(userId, roles) {
  await apiClient.put(`/users/${userId}/roles`, { roles })
}

export async function updateUserStatus(userId, { accountStatus, reason }) {
  await apiClient.patch(`/users/${userId}/status`, {
    accountStatus,
    ...(reason ? { reason } : {}),
  })
}
