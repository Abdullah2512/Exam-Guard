import axios from 'axios'
import { toApiError } from './apiError.js'
import { clearToken, getAccessToken } from './tokenStorage.js'

const DEFAULT_BASE_URL = import.meta.env.DEV ? 'http://localhost:5000/api/v1' : '/api/v1'

// Codes the backend's `authenticate` middleware uses when a token or its
// account is no longer usable. Checking the code rather than the 401 status
// matters: a wrong current password on change-password is also a 401.
const SESSION_ENDING_CODES = new Set([
  'AUTH_REQUIRED',
  'INVALID_TOKEN',
  'TOKEN_EXPIRED',
  'ACCOUNT_LOCKED',
  'ACCOUNT_INACTIVE',
  'ACCOUNT_NOT_ACTIVE',
])

let handleSessionEnd = () => {}

/** Registers what happens when the backend rejects the current session. */
export function onSessionEnd(handler) {
  handleSessionEnd = handler
}

const apiClient = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || DEFAULT_BASE_URL,
  timeout: 20_000,
})

apiClient.interceptors.request.use((config) => {
  const token = getAccessToken()
  if (token && !config.headers.has('Authorization')) {
    config.headers.set('Authorization', `Bearer ${token}`)
  }
  return config
})

apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    const apiError = toApiError(error)
    const token = getAccessToken()
    // Ignore late replies to requests made with an earlier session's token.
    const usedCurrentToken =
      token !== null && error.config?.headers?.get('Authorization') === `Bearer ${token}`

    if (usedCurrentToken && SESSION_ENDING_CODES.has(apiError.code)) {
      clearToken()
      handleSessionEnd(apiError)
    }
    return Promise.reject(apiError)
  },
)

export default apiClient
