import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { DASHBOARD_PATH, LOGIN_PATH } from '../../app/navigation.js'
import SessionStatus from './SessionStatus.jsx'
import { useAuth } from './useAuth.js'

/** Requires a signed-in user. The API still authorizes every request itself. */
export function ProtectedRoute() {
  const { status, loggedOut } = useAuth()
  const location = useLocation()

  if (status === 'authenticated') return <Outlet />
  if (status === 'unauthenticated') {
    // After a deliberate sign-out the next person should start at the dashboard.
    const state = loggedOut ? null : { from: location }
    return <Navigate to={LOGIN_PATH} replace state={state} />
  }
  return <SessionStatus />
}

/** For pages such as login that a signed-in user should skip. */
export function GuestRoute() {
  const { status } = useAuth()
  const location = useLocation()

  if (status === 'unauthenticated') return <Outlet />
  if (status === 'authenticated') {
    return <Navigate to={location.state?.from ?? DASHBOARD_PATH} replace />
  }
  return <SessionStatus />
}
