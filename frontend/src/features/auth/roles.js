// Role keys exactly as defined by ROLES in backend/config/constants.js.
export const ROLES = {
  ADMINISTRATOR: 'administrator',
  EXAM_COORDINATOR: 'exam_coordinator',
  MODERATOR: 'moderator',
  INSTRUCTOR: 'instructor',
  INVIGILATOR: 'invigilator',
  STUDENT: 'student',
}

export const ROLE_LABELS = {
  [ROLES.ADMINISTRATOR]: 'Administrator',
  [ROLES.EXAM_COORDINATOR]: 'Exam Coordinator',
  [ROLES.MODERATOR]: 'Moderator',
  [ROLES.INSTRUCTOR]: 'Instructor',
  [ROLES.INVIGILATOR]: 'Invigilator',
  [ROLES.STUDENT]: 'Student',
}

// The order in which the backend picks a dashboard for a user with several roles.
const ROLE_PRIORITY = [
  ROLES.ADMINISTRATOR,
  ROLES.EXAM_COORDINATOR,
  ROLES.MODERATOR,
  ROLES.INSTRUCTOR,
  ROLES.INVIGILATOR,
  ROLES.STUDENT,
]

/** The user's roles that this app knows, highest priority first. */
export function getKnownRoles(user) {
  const roles = Array.isArray(user?.roles) ? user.roles : []
  return ROLE_PRIORITY.filter((role) => roles.includes(role))
}
