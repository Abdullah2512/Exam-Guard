import { getKnownRoles, ROLES } from '../auth/roles.js'

export const EXAMS_PATH = '/exam-scheduling'

export const getExamPath = (id) => `${EXAMS_PATH}/${id}`

// Allowed values from backend/utils/examOpsValidators.js.
export const EXAM_STATUSES = [
  { value: 'scheduled', label: 'Scheduled' },
  { value: 'in_progress', label: 'In progress' },
  { value: 'completed', label: 'Completed' },
  { value: 'cancelled', label: 'Cancelled' },
]

/** What the user's roles allow, following examSessionRouter in examOpsRoutes.js. */
export function getExamAccess(user) {
  const roles = getKnownRoles(user)
  const has = (...wanted) => wanted.some((role) => roles.includes(role))
  const canManage = has(ROLES.ADMINISTRATOR, ROLES.EXAM_COORDINATOR)
  const isStaff = canManage || has(ROLES.INVIGILATOR, ROLES.INSTRUCTOR)
  return {
    canManage,
    isStaff,
    canSeePaper: canManage || has(ROLES.INSTRUCTOR),
    canSeeInvigilators: canManage || has(ROLES.INVIGILATOR),
    canSeeRooms: canManage || has(ROLES.INVIGILATOR),
    isInvigilator: has(ROLES.INVIGILATOR),
    // Which exams the API lists: the first matching role decides.
    scope: canManage
      ? 'all'
      : has(ROLES.INVIGILATOR)
        ? 'invigilated'
        : has(ROLES.INSTRUCTOR)
          ? 'taught'
          : 'enrolled',
  }
}

/** Finished exams are kept as they were, although the API would still edit some fields. */
export const isOpen = ({ status }) => status === 'scheduled' || status === 'in_progress'

const start = {
  status: 'in_progress',
  label: 'Start exam',
  done: 'Exam started',
  description: 'This marks the exam as in progress. It cannot be set back to scheduled.',
}
const complete = {
  status: 'completed',
  label: 'Mark as completed',
  done: 'Exam marked as completed',
  description: 'A completed exam cannot be reopened, and its rooms can no longer be changed.',
}
const cancel = {
  status: 'cancelled',
  label: 'Cancel exam',
  done: 'Exam cancelled',
  description: 'This cannot be undone. To hold the exam later, schedule a new one.',
  variant: 'danger',
}

/** Status changes the API accepts, from SESSION_TRANSITIONS in examOpsService.js. */
const transitions = {
  scheduled: [start, complete, cancel],
  in_progress: [complete, cancel],
}

export const getTransitions = ({ status }) => transitions[status] ?? []
