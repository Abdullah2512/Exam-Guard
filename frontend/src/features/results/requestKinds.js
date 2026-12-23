import { toMarkUpdates, validateMarkChanges } from './markChanges.js'
import MarkChangesField from './MarkChangesField.jsx'
import { decisionFields, noteFields } from './resultFields.js'
import { GRACE_PATH, RECHECKING_PATH } from './resultRules.js'
import { graceApi, recheckingApi } from './resultService.js'

const isUndecided = ({ status }) => status === 'requested' || status === 'under_review'

const startReview = {
  label: 'Start review',
  done: 'Review started',
  description: 'This shows that the request is being looked at. You can then record a decision.',
  fields: noteFields,
  action: 'start-review',
}

const createDecision = (description) => ({
  label: 'Record decision',
  done: 'Decision recorded',
  description,
  fields: decisionFields,
  action: 'decision',
})

const withdraw = {
  label: 'Withdraw request',
  done: 'Request withdrawn',
  description: 'A withdrawn request cannot be reopened, but a new one can be made.',
  fields: noteFields,
  action: 'withdraw',
  variant: 'secondary',
}

const getReviewSteps = (request, canModerate, decision) => [
  ...(canModerate && request.status === 'requested' ? [startReview] : []),
  ...(canModerate && isUndecided(request)
    ? [{ ...decision, variant: request.status === 'requested' ? 'secondary' : 'primary' }]
    : []),
]

const applyGrace = {
  label: 'Apply grace marks',
  done: 'Grace marks applied',
  description: 'This adds the marks to the result’s total and works out its grade again. It cannot be undone.',
  fields: noteFields,
  action: 'apply',
}

/** Approved grace marks hold back publishing until they are applied or withdrawn. */
const canApply = ({ status, result }) => status === 'approved' && result.status !== 'published'

/**
 * How each kind of request differs, for the pages they share.
 * getSteps(request, access, user) lists what the API lets this user do now:
 * { label, done, description, fields, action, toBody?(values), variant? }
 */
export const graceRequests = {
  api: graceApi,
  path: GRACE_PATH,
  title: 'Grace marks',
  name: 'Grace mark request',
  statuses: [
    { value: 'requested', label: 'Requested' },
    { value: 'under_review', label: 'Under review' },
    { value: 'approved', label: 'Approved, not applied' },
    { value: 'applied', label: 'Applied' },
    { value: 'rejected', label: 'Rejected' },
    { value: 'withdrawn', label: 'Withdrawn' },
  ],
  getIntro: ({ canModerate }) =>
    canModerate
      ? 'Requests from instructors to add marks to a result before it is published.'
      : 'Your requests to add marks to a result. Make one from the result’s page.',
  describe: ({ requestedAdjustment }) => `Add ${requestedAdjustment} marks`,
  getDetails: ({ requestedAdjustment, requestedByName }) => [
    ['Marks to add', requestedAdjustment],
    ['Requested by', requestedByName],
  ],
  /** Why a moderator cannot decide an open request themselves, if so. */
  getNotice(request, { canModerate }, user) {
    if (!canModerate || !isUndecided(request)) return null
    if (request.requestedBy === user.id) {
      return 'You made this request, so another moderator has to decide it.'
    }
    return request.result.studentUserId === user.id
      ? 'This is about your own result, so another moderator has to decide it.'
      : null
  },
  getSteps(request, access, user) {
    const canWithdraw =
      access.canGrade &&
      (isUndecided(request) || canApply(request)) &&
      (access.isAdministrator || request.requestedBy === user.id)
    return [
      ...getReviewSteps(
        request,
        access.canModerate && !graceRequests.getNotice(request, access, user),
        createDecision('Approving does not change the result yet. The marks are applied as a separate step.'),
      ),
      ...(access.canModerate && canApply(request) ? [applyGrace] : []),
      ...(canWithdraw ? [withdraw] : []),
    ]
  },
}

const createCompletion = (questions) => ({
  label: 'Complete rechecking',
  done: 'Rechecking completed',
  description: 'Changed marks update the published total and grade at once, and the student sees them.',
  fields: [
    {
      name: 'markUpdates',
      label: 'Question marks',
      control: MarkChangesField,
      emptyValue: {},
      validate: validateMarkChanges(questions),
      inputProps: { questions },
      hint: 'Change only the marks that were wrong. Leave them all as they are if the marking was right.',
    },
    {
      name: 'resolution',
      label: 'Outcome',
      type: 'textarea',
      required: true,
      requiredText: 'Explain the outcome to the student.',
      maxLength: 1000,
      hint: 'The student sees this.',
    },
  ],
  action: 'complete',
  toBody: ({ markUpdates, resolution }) => ({
    resolution,
    markUpdates: toMarkUpdates(questions, markUpdates),
  }),
})

const canComplete = (request, { canModerate }) => canModerate && request.status === 'approved'

export const recheckingRequests = {
  api: recheckingApi,
  path: RECHECKING_PATH,
  title: 'Rechecking',
  name: 'Rechecking request',
  statuses: [
    { value: 'requested', label: 'Requested' },
    { value: 'under_review', label: 'Under review' },
    { value: 'approved', label: 'Approved, not completed' },
    { value: 'completed', label: 'Completed' },
    { value: 'rejected', label: 'Rejected' },
    { value: 'withdrawn', label: 'Withdrawn' },
  ],
  getIntro: ({ isStaff, isStudent }) => {
    if (!isStaff) return 'Your requests to have a published result checked again. Make one from the result’s page.'
    return isStudent
      ? 'Requests from students to have a published result checked again. The server does not list your own here if you only teach; open them from your result.'
      : 'Requests from students to have a published result checked again.'
  },
  describe: ({ requestNumber }) => `Request ${requestNumber} for this result`,
  getDetails: ({ requestNumber, studentName }) => [
    ['Requested by', studentName],
    ['Request number', requestNumber],
  ],
  getNotice(request, { canModerate }, user) {
    if (!canModerate || !(isUndecided(request) || request.status === 'approved')) return null
    if (request.studentUserId === user.id) {
      return 'This is about your own result, so another moderator has to deal with it.'
    }
    return request.markedByYou
      ? 'You marked or submitted this result, so another moderator has to recheck it.'
      : null
  },
  /** Whether getSteps needs the result's questions with their marks. */
  needsQuestions: canComplete,
  getSteps(request, access, user) {
    const isOwn = request.studentUserId === user.id
    const canDecide = access.canModerate && !isOwn && !request.markedByYou
    const canWithdraw =
      isUndecided(request) &&
      (access.isAdministrator || (access.isStudent && isOwn))
    return [
      ...getReviewSteps(
        request,
        canDecide,
        createDecision('Approving does not change any marks yet. They are changed when you complete the rechecking.'),
      ),
      ...(canDecide && canComplete(request, access) ? [createCompletion(request.questions)] : []),
      ...(canWithdraw ? [withdraw] : []),
    ]
  },
}
