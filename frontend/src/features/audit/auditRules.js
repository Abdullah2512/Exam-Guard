import { formatCode } from '../../lib/format.js'

export const AUDIT_PATH = '/audit-logs'

export const getAuditPath = (id) => `${AUDIT_PATH}/${id}`

// Action codes look like "auth.login_failed": an area, then what happened.
const areas = { auth: 'Sign-in', qb: 'Question bank' }

export const describeAction = (action) => formatCode(action.split('.').at(-1))

export function describeArea(action) {
  const [area] = action.split('.')
  return areas[area] ?? formatCode(area)
}

// Every entityType the backend's services record.
export const RECORD_TYPES = [
  'academic_term',
  'attendance',
  'course',
  'course_learning_outcome',
  'course_offering',
  'department',
  'enrollment',
  'exam_session',
  'grace_mark_request',
  'incident',
  'instructor_profile',
  'invigilator_assignment',
  'notification',
  'paper',
  'paper_version',
  'program',
  'program_course',
  'question',
  'question_mark',
  'question_version',
  'rechecking_request',
  'report',
  'result',
  'room',
  'seat',
  'seat_allocation',
  'section',
  'student_profile',
  'topic',
  'user',
].map((value) => ({ value, label: formatCode(value) }))
