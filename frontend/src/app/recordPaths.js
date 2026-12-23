import { getRecordPath } from '../features/academic/entities.jsx'
import { getExamPath } from '../features/exams/examRules.js'
import { getIncidentPath } from '../features/incidents/incidentRules.js'
import { getPaperPath } from '../features/papers/paperRules.js'
import { GRACE_PATH, getResultPath, RECHECKING_PATH } from '../features/results/resultRules.js'
import { findItemByPath, getItemForUser } from './navigation.js'

const getUserPath = (id) => `/users/${id}`
const academic = (resource) => (id) => getRecordPath(resource, id)

/** Record types the backend names in audit entries that have a page of their own. */
const paths = {
  user: getUserPath,
  student_profile: getUserPath,
  instructor_profile: getUserPath,
  department: academic('departments'),
  program: academic('programs'),
  course: academic('courses'),
  academic_term: academic('academic-terms'),
  section: academic('sections'),
  course_offering: academic('course-offerings'),
  enrollment: academic('enrollments'),
  question: (id) => `/question-bank/questions/${id}`,
  paper: getPaperPath,
  exam_session: getExamPath,
  incident: getIncidentPath,
  room: (id) => `/seating/rooms/${id}`,
  result: getResultPath,
  grace_mark_request: (id) => `${GRACE_PATH}/${id}`,
  rechecking_request: (id) => `${RECHECKING_PATH}/${id}`,
}

/** The page of a record, or undefined if it has none or it is not in the user's navigation. */
export function getRecordLink(type, id, user) {
  if (!id || !Object.hasOwn(paths, type)) return undefined
  const path = paths[type](id)
  return getItemForUser(findItemByPath(path), user) ? path : undefined
}
