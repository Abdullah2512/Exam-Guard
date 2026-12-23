import apiClient from '../../services/apiClient.js'
import { fetchExamStudents } from '../attendance/attendanceService.js'
import { examLookup } from '../exams/examLookups.js'
import { getExamAccess } from '../exams/examRules.js'
import { INVIGILATION_PATH } from '../invigilation/dutyRules.js'
import { fetchExamInvigilators } from '../invigilation/invigilationService.js'

export const INCIDENTS_PATH = `${INVIGILATION_PATH}/incidents`

export const getIncidentPath = (id) => `${INCIDENTS_PATH}/${id}`

// Allowed values from backend/utils/examOpsValidators.js.
export const INCIDENT_CATEGORIES = [
  { value: 'unfair_means', label: 'Unfair means' },
  { value: 'late_arrival', label: 'Late arrival' },
  { value: 'attendance', label: 'Attendance' },
  { value: 'disruption', label: 'Disruption' },
  { value: 'other', label: 'Other' },
]
export const INCIDENT_STATUSES = [
  { value: 'open', label: 'Open' },
  { value: 'under_review', label: 'Under review' },
  { value: 'resolved', label: 'Resolved' },
  { value: 'dismissed', label: 'Dismissed' },
]

/** INCIDENT_TRANSITIONS in backend/services/examOpsService.js. */
const transitions = {
  open: ['under_review', 'resolved', 'dismissed'],
  under_review: ['resolved', 'dismissed'],
}

export const getNextStatuses = ({ status }) =>
  INCIDENT_STATUSES.filter(({ value }) => transitions[status]?.includes(value))

const needsNotes = ({ status }) => status === 'resolved' || status === 'dismissed'

export const getStatusFields = (incident) => [
  {
    name: 'status',
    label: 'New status',
    type: 'select',
    required: true,
    options: getNextStatuses(incident),
    inputProps: { emptyLabel: 'Choose a status' },
  },
  {
    name: 'resolutionNotes',
    label: 'Outcome',
    type: 'textarea',
    visible: needsNotes,
    required: true,
    requiredText: 'Explain the outcome.',
    maxLength: 2000,
    hint: 'A resolved or dismissed incident cannot be reopened.',
  },
]

/** Searches a short list that the API returns whole. */
const createLocalLookup = (load, toOption) => ({
  async fetchPage({ search = '', limit, ...params }) {
    const options = (await load(params)).map(toOption)
    const matches = options.filter(({ label, detail = '' }) =>
      `${label} ${detail}`.toLowerCase().includes(search.toLowerCase()),
    )
    return { items: matches.slice(0, limit), meta: { total: matches.length } }
  },
  toOption: (option) => option,
})

const createRoomLookup = (user) =>
  createLocalLookup(
    async ({ examSessionId }) => {
      if (!getExamAccess(user).canManage) {
        // The API accepts only the invigilator's own rooms.
        const duties = await fetchExamInvigilators(examSessionId)
        return duties.filter(
          ({ invigilatorUserId, assignmentStatus }) =>
            invigilatorUserId === user.id && assignmentStatus !== 'cancelled',
        )
      }
      const response = await apiClient.get(`/exam-sessions/${examSessionId}/rooms`)
      return response.data.data
    },
    ({ roomId, roomCode, building }) => ({ id: roomId, label: roomCode, detail: building ?? '' }),
  )

const createStudentLookup = (user) =>
  createLocalLookup(
    async ({ examSessionId }) =>
      (await fetchExamStudents(examSessionId, getExamAccess(user))).students,
    ({ id, studentName, studentNumber, seatCode }) => ({
      id,
      label: studentName,
      detail: [studentNumber, seatCode && `seat ${seatCode}`].filter(Boolean).join(', '),
    }),
  )

/** Call when the form opens: the lookups must stay the same while it is shown. */
export function getReportFields(user) {
  const ofExam = {
    type: 'record',
    waitFor: ({ examSessionId }) => (examSessionId ? undefined : 'Choose the exam first.'),
    params: ({ examSessionId }) => ({ examSessionId }),
  }
  return [
    {
      name: 'examSessionId',
      label: 'Exam',
      type: 'record',
      required: true,
      lookup: examLookup,
      resets: ['roomId', 'enrollmentId'],
      emptyText: 'No matching exams.',
    },
    {
      name: 'category',
      label: 'Category',
      type: 'select',
      required: true,
      options: INCIDENT_CATEGORIES,
      inputProps: { emptyLabel: 'Choose a category' },
    },
    {
      ...ofExam,
      name: 'roomId',
      label: 'Room',
      lookup: createRoomLookup(user),
      emptyText: 'No matching rooms.',
    },
    {
      ...ofExam,
      name: 'enrollmentId',
      label: 'Student',
      lookup: createStudentLookup(user),
      hint: 'Leave empty if the incident is not about one student.',
      emptyText: 'No matching students.',
    },
    {
      name: 'description',
      label: 'What happened',
      type: 'textarea',
      required: true,
      maxLength: 2000,
      hint: 'Files cannot be attached, so describe any evidence and where it is kept.',
    },
  ]
}
