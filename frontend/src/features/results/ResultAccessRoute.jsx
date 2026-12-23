import { Navigate, Outlet } from 'react-router-dom'
import { useAuth } from '../auth/useAuth.js'
import { getResultAccess, RESULTS_PATH } from './resultRules.js'

/** Pages that need one of getResultAccess's permissions, such as `canSeeGrace`. */
export default function ResultAccessRoute({ need }) {
  const { user } = useAuth()
  return getResultAccess(user)[need] ? <Outlet /> : <Navigate to={RESULTS_PATH} replace />
}
