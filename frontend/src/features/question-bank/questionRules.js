import { getKnownRoles, ROLES } from '../auth/roles.js'

export const QUESTION_BANK_PATH = '/question-bank'

export const getQuestionPath = (id) => `${QUESTION_BANK_PATH}/questions/${id}`

// Allowed values from backend/utils/questionBankValidators.js.
export const QUESTION_TYPES = [
  { value: 'mcq', label: 'Multiple choice' },
  { value: 'short_answer', label: 'Short answer' },
  { value: 'descriptive', label: 'Descriptive' },
  { value: 'numerical', label: 'Numerical' },
  { value: 'case_based', label: 'Case based' },
]
export const DIFFICULTIES = [
  { value: 'easy', label: 'Easy' },
  { value: 'medium', label: 'Medium' },
  { value: 'hard', label: 'Hard' },
]
export const VERSION_STATUSES = [
  { value: 'draft', label: 'Draft' },
  { value: 'submitted', label: 'Submitted' },
  { value: 'revision_required', label: 'Revision required' },
  { value: 'approved', label: 'Approved' },
  { value: 'rejected', label: 'Rejected' },
  { value: 'archived', label: 'Archived' },
]
export const QUESTION_STATUSES = [
  { value: 'active', label: 'Active' },
  { value: 'archived', label: 'Archived' },
]

export const getLabel = (options, value) =>
  options.find((option) => option.value === value)?.label ?? value

export const hasOptions = (questionType) => questionType === 'mcq'

/** Options are lettered by position: A, B, C and so on. */
export const getOptionLetter = (index) => String.fromCharCode(65 + index)
export const MAX_OPTIONS = 26

/** The database refuses to change or delete a version in any other status. */
export const isEditable = ({ status }) => status === 'draft' || status === 'revision_required'

const { ADMINISTRATOR, EXAM_COORDINATOR, MODERATOR, INSTRUCTOR } = ROLES

/**
 * What the user's roles allow, following questionBankRoutes.js. An instructor
 * may only author for courses they teach. With one of the broader roles as
 * well, the API also shows them courses that they cannot author for.
 */
export function getQuestionBankAccess(user) {
  const roles = getKnownRoles(user)
  const isAdministrator = roles.includes(ADMINISTRATOR)
  const isInstructor = roles.includes(INSTRUCTOR)
  return {
    roles,
    isAdministrator,
    canAuthor: isAdministrator || isInstructor,
    seesEveryQuestion: isAdministrator || roles.includes(MODERATOR),
    seesUntaughtCourses:
      !isAdministrator &&
      isInstructor &&
      (roles.includes(MODERATOR) || roles.includes(EXAM_COORDINATOR)),
  }
}

// QUESTION_TRANSITIONS in backend/services/questionBankService.js.
const AUTHORS = [INSTRUCTOR, ADMINISTRATOR]
const REVIEWERS = [MODERATOR, ADMINISTRATOR]
const transitions = {
  draft: { submitted: AUTHORS, archived: AUTHORS },
  revision_required: { submitted: AUTHORS, archived: AUTHORS },
  submitted: { approved: REVIEWERS, revision_required: REVIEWERS, rejected: REVIEWERS },
  approved: { archived: [MODERATOR, INSTRUCTOR, ADMINISTRATOR] },
  rejected: { archived: AUTHORS },
  archived: {},
}

/** The statuses this user can move a version to. `canEdit`: may author it. */
export function getNextStatuses(status, roles, canEdit) {
  // The API checks the course only for users who are neither of these.
  const isReviewer = roles.some((role) => REVIEWERS.includes(role))
  if (!isReviewer && !canEdit) return []
  return Object.entries(transitions[status] ?? {})
    .filter(([, allowed]) => roles.some((role) => allowed.includes(role)))
    .map(([next]) => next)
}

export const statusActions = {
  submitted: {
    label: 'Submit for review',
    done: 'Submitted for review',
    variant: 'primary',
    body: 'A moderator reviews it next. Its content cannot be changed unless they ask for a revision.',
  },
  approved: {
    label: 'Approve',
    done: 'Version approved',
    variant: 'primary',
    body: 'It can then be used in exam papers. Its content is final, and later changes need a new version.',
  },
  revision_required: {
    label: 'Request revision',
    done: 'Revision requested',
    variant: 'primary',
    body: 'The author can then edit it and submit it again. A reason cannot be recorded here, so tell the author what to change.',
  },
  rejected: {
    label: 'Reject',
    done: 'Version rejected',
    variant: 'danger',
    body: 'It cannot be edited or submitted again. The author can write a new version of the question.',
  },
  archived: {
    label: 'Archive version',
    done: 'Version archived',
    variant: 'danger',
    body: 'It can no longer be edited, submitted or added to a paper, and this cannot be undone. The question and its other versions are kept.',
  },
}
