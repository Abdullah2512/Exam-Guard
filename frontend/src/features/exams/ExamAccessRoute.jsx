import { Navigate, Outlet, useParams } from 'react-router-dom'
import { useAuth } from '../auth/useAuth.js'
import { getExamAccess, getExamPath } from './examRules.js'

/**
 * Pages that need one of getExamAccess's permissions, such as `canManage`.
 * Others go to the exam's own page, or to `fallback` when no exam is involved.
 */
export default function ExamAccessRoute({ need, fallback }) {
  const { examId } = useParams()
  const { user } = useAuth()
  if (getExamAccess(user)[need]) return <Outlet />
  return <Navigate to={examId ? getExamPath(examId) : fallback} replace />
}
