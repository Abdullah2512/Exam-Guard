import { getKnownRoles, ROLES } from '../auth/roles.js'

export const PAPERS_PATH = '/paper-moderation'

export const getPaperPath = (id) => `${PAPERS_PATH}/${id}`

export const getPrintPath = (id, versionId) => `${getPaperPath(id)}/print/${versionId}`

// Allowed values from backend/utils/questionBankValidators.js.
export const PAPER_STATUSES = [
  { value: 'draft', label: 'Draft' },
  { value: 'submitted', label: 'Submitted' },
  { value: 'under_moderation', label: 'Under moderation' },
  { value: 'revision_required', label: 'Revision required' },
  { value: 'approved', label: 'Approved' },
  { value: 'rejected', label: 'Rejected' },
  { value: 'released', label: 'Released' },
]
export const DECISIONS = [
  { value: 'approved', label: 'Approve' },
  { value: 'revision_required', label: 'Request revision' },
  { value: 'rejected', label: 'Reject' },
]

/** The database refuses to change the questions of a version in any other status. */
export const isEditable = ({ status }) => status === 'draft' || status === 'revision_required'

/** What the user's roles allow, following paperRouter in questionBankRoutes.js. */
export function getPaperAccess(user) {
  const roles = getKnownRoles(user)
  const has = (role) => roles.includes(role)
  const isAdministrator = has(ROLES.ADMINISTRATOR)
  const isModerator = has(ROLES.MODERATOR)
  const isCoordinator = has(ROLES.EXAM_COORDINATOR)
  const isInstructor = has(ROLES.INSTRUCTOR)
  return {
    isAdministrator,
    canAuthor: isAdministrator || isInstructor,
    canModerate: isAdministrator || isModerator,
    canRelease: isAdministrator || isCoordinator,
    // Coordinators cannot open questions, which hold the options and answers.
    canSeeAnswers: isAdministrator || isModerator || isInstructor,
    seesEveryPaper: isAdministrator || isModerator || isCoordinator,
    // A coordinator with no other role gets approved and released versions only.
    seesFinishedOnly: isCoordinator && !isAdministrator && !isModerator && !isInstructor,
  }
}

/** Steps that take an optional note. `path` is the API's endpoint for the step. */
const steps = {
  submit: {
    path: 'submit',
    label: 'Submit for moderation',
    done: 'Submitted for moderation',
    description: 'Its questions and marks cannot be changed unless a moderator asks for a revision.',
  },
  start: {
    path: 'start-moderation',
    label: 'Start moderation',
    done: 'Moderation started',
    description: 'This shows the author that the review has begun. You can then record a decision.',
  },
  release: {
    path: 'release',
    label: 'Release paper',
    done: 'Paper released',
    description: 'This marks the approved version as released for exam scheduling. It cannot be undone.',
  },
}

/** The next step this user can take with a version, or null. */
export function getNextStep({ status, questionCount }, access, canEdit) {
  if (canEdit && isEditable({ status }) && questionCount > 0) return steps.submit
  if (access.canModerate && status === 'submitted') return steps.start
  if (access.canRelease && status === 'approved') return steps.release
  return null
}
