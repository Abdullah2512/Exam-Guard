import { Navigate, useParams } from 'react-router-dom'
import { ACADEMICS_PATH, entities, findEntity } from '../../features/academic/entities.jsx'
import { getKnownRoles, ROLES } from '../../features/auth/roles.js'
import { useAuth } from '../../features/auth/useAuth.js'
import NoAccess from '../NoAccess.jsx'
import NotFoundPage from '../NotFoundPage.jsx'
import AcademicDetailPage from './AcademicDetailPage.jsx'
import AcademicListPage from './AcademicListPage.jsx'
import MyCoursesPage from './MyCoursesPage.jsx'

/**
 * Picks the page for /academics/:resource?/:recordId?. Administrators manage
 * every record. Instructors and students get My Courses, and an instructor can
 * also open an offering; the API refuses offerings that are not theirs.
 */
export default function AcademicPages() {
  const { user } = useAuth()
  const { resource, recordId } = useParams()
  const roles = getKnownRoles(user)
  const canManage = roles.includes(ROLES.ADMINISTRATOR)

  if (!resource) {
    return canManage ? (
      <Navigate to={`${ACADEMICS_PATH}/${entities[0].resource}`} replace />
    ) : (
      <MyCoursesPage />
    )
  }

  const entity = findEntity(resource)
  if (!entity) return <NotFoundPage />

  const canView =
    canManage ||
    (resource === 'course-offerings' && Boolean(recordId) && roles.includes(ROLES.INSTRUCTOR))
  if (!canView) return <NoAccess />

  // Keys give each kind of record, and each record, its own page state.
  return recordId ? (
    <AcademicDetailPage key={`${resource}/${recordId}`} entity={entity} canManage={canManage} />
  ) : (
    <AcademicListPage key={resource} entity={entity} />
  )
}
