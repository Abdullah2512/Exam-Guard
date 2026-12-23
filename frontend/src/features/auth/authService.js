import apiClient from '../../services/apiClient.js'
import { ApiError } from '../../services/apiError.js'

/** Resolves to { user, token: { accessToken, tokenType, expiresIn, expiresAt } }. */
export async function login({ email, password }) {
  const response = await apiClient.post('/auth/login', { email, password })
  const { user, token } = response.data?.data ?? {}
  if (!user || !token?.accessToken) {
    throw new ApiError('The server sent an unexpected response. Try again shortly.')
  }
  return { user, token }
}

export async function fetchCurrentUser() {
  const response = await apiClient.get('/auth/me')
  const user = response.data?.data
  if (!user?.id) {
    throw new ApiError('The server sent an unexpected response. Try again shortly.')
  }
  return user
}

export const updateOwnName = (changes) => apiClient.patch('/users/me', changes)

export const changePassword = ({ currentPassword, newPassword }) =>
  apiClient.patch('/auth/change-password', { currentPassword, newPassword })

/**
 * Records the logout in the audit log. The backend does not revoke the token,
 * so it is passed explicitly: the caller has already discarded its own copy.
 */
export async function recordLogout(accessToken) {
  await apiClient.post('/auth/logout', null, {
    headers: { Authorization: `Bearer ${accessToken}` },
  })
}
