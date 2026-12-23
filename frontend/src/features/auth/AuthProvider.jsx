import { useCallback, useEffect, useMemo, useState } from 'react'
import { onSessionEnd } from '../../services/apiClient.js'
import {
  clearToken,
  getAccessToken,
  getTokenExpiry,
  saveToken,
} from '../../services/tokenStorage.js'
import { AuthContext } from './authContext.js'
import * as authService from './authService.js'

const MAX_TIMEOUT = 2 ** 31 - 1

/**
 * status: 'loading'          a stored token is being checked with the backend
 *         'authenticated'    `user` is set
 *         'unauthenticated'  `notice` may explain why the session ended
 *         'error'            the check failed for a reason unrelated to the token
 */
const signedOut = (details) => ({
  status: 'unauthenticated',
  user: null,
  notice: null,
  loggedOut: false,
  ...details,
})
const signedIn = (user) => ({ status: 'authenticated', user })
const LOADING = { status: 'loading', user: null }

function sessionEndNotice(error) {
  return error.status === 403
    ? error.message // The backend explains account problems, e.g. a locked account.
    : 'Your session has ended. Sign in again to continue.'
}

export default function AuthProvider({ children }) {
  const [session, setSession] = useState(() => (getAccessToken() ? LOADING : signedOut()))

  useEffect(() => {
    onSessionEnd((error) => setSession(signedOut({ notice: sessionEndNotice(error) })))
    return () => onSessionEnd(() => {})
  }, [])

  // Entering 'loading' (first render with a stored token, or a retry) starts a check.
  useEffect(() => {
    if (session.status !== 'loading') return undefined

    let active = true
    authService
      .fetchCurrentUser()
      .then(signedIn, (error) => ({ status: 'error', user: null, error }))
      .then((nextSession) => {
        // A rejected token has been cleared, and onSessionEnd has set the state.
        if (active && getAccessToken()) setSession(nextSession)
      })
    return () => {
      active = false
    }
  }, [session.status])

  // At expiry, ask the backend instead of trusting this device's clock. A
  // rejected token then ends the session through onSessionEnd.
  useEffect(() => {
    const expiry = getTokenExpiry()
    if (session.status !== 'authenticated' || expiry === null) return undefined

    const delay = Math.min(Math.max(expiry - Date.now(), 0) + 1000, MAX_TIMEOUT)
    const timer = setTimeout(() => authService.fetchCurrentUser().catch(() => {}), delay)
    return () => clearTimeout(timer)
  }, [session.status])

  const login = useCallback(async (credentials) => {
    const { user, token } = await authService.login(credentials)
    saveToken(token)
    setSession(signedIn(user))
  }, [])

  const logout = useCallback(() => {
    const token = getAccessToken()
    clearToken()
    setSession(signedOut({ loggedOut: true }))
    // Signing out must work offline, so a failed audit call is not reported.
    if (token) authService.recordLogout(token).catch(() => {})
  }, [])

  const retry = useCallback(() => setSession(LOADING), [])

  const value = useMemo(
    () => ({
      ...session,
      isAuthenticated: session.status === 'authenticated',
      isLoading: session.status === 'loading',
      login,
      logout,
      retry,
    }),
    [session, login, logout, retry],
  )

  return <AuthContext value={value}>{children}</AuthContext>
}
