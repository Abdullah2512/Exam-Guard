import { fetchInvigilators } from './invigilationService.js'

export const INVIGILATION_PATH = '/invigilation'

export const getInvigilationPath = (examId) => `${INVIGILATION_PATH}/${examId}`

// Allowed values from backend/utils/examOpsValidators.js.
export const DUTY_STATUSES = [
  { value: 'assigned', label: 'Assigned' },
  { value: 'confirmed', label: 'Confirmed' },
  { value: 'completed', label: 'Completed' },
  { value: 'cancelled', label: 'Cancelled' },
]

const isExamOpen = ({ sessionStatus }) => ['scheduled', 'in_progress'].includes(sessionStatus)

export const isUpcoming = (duty) => isExamOpen(duty) && duty.assignmentStatus !== 'cancelled'

/** Invigilators may only confirm, and only a duty still waiting for that. */
export const canConfirm = (duty) => isExamOpen(duty) && duty.assignmentStatus === 'assigned'

const invigilatorLookup = {
  fetchPage: fetchInvigilators,
  toOption: ({ id, givenName, familyName, email }) => ({
    id,
    label: `${givenName} ${familyName}`,
    detail: email,
  }),
}

export const assignFields = [
  {
    name: 'invigilatorUserId',
    label: 'Invigilator',
    type: 'record',
    required: true,
    lookup: invigilatorLookup,
    hint: 'Active users with the invigilator role. Someone with a duty at the same time is refused.',
    emptyText: 'No matching invigilators.',
  },
]

export const statusFields = [
  {
    name: 'assignmentStatus',
    label: 'Duty status',
    type: 'select',
    required: true,
    options: DUTY_STATUSES,
    hint: 'A cancelled duty frees the invigilator for other exams at that time.',
  },
]
