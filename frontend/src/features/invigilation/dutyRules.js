import { getKnownRoles, ROLES } from '../auth/roles.js'
import { fetchExams } from '../exams/examService.js'
import { fetchUser, fetchUsers } from '../users/userService.js'
import { fetchExamInvigilators } from './invigilationService.js'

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

const allInvigilators = {
  fetchPage: (params) => fetchUsers({ ...params, role: ROLES.INVIGILATOR, status: 'active' }),
  fetchOne: fetchUser,
  toOption: ({ id, givenName, familyName, email }) => ({
    id,
    label: `${givenName} ${familyName}`,
    detail: email,
  }),
}

const RECENT_DAYS = 90
const MAX_EXAMS = 30

/** Everyone with a duty in the exams from the last 90 days onwards, by name. */
async function fetchKnownInvigilators() {
  const from = new Date(Date.now() - RECENT_DAYS * 24 * 60 * 60 * 1000).toISOString()
  const { items } = await fetchExams({ from, limit: MAX_EXAMS })
  const duties = await Promise.all(items.map(({ id }) => fetchExamInvigilators(id)))
  const people = new Map(duties.flat().map((duty) => [duty.invigilatorUserId, duty]))
  return [...people.values()].sort((a, b) => a.invigilatorName.localeCompare(b.invigilatorName))
}

/**
 * For coordinators, who may assign invigilators but not list users. The only
 * people the API shows them are those who already have a duty in some exam.
 */
function createKnownInvigilators() {
  let request = null
  const load = () => {
    request ??= fetchKnownInvigilators().catch((error) => {
      request = null // Let the next opening try again.
      throw error
    })
    return request
  }
  return {
    async fetchPage({ search = '', limit }) {
      const people = await load()
      const matches = people.filter(({ invigilatorName, invigilatorEmail }) =>
        `${invigilatorName} ${invigilatorEmail}`.toLowerCase().includes(search.toLowerCase()),
      )
      return { items: matches.slice(0, limit), meta: { total: matches.length } }
    },
    fetchOne: async (id) => (await load()).find((person) => person.invigilatorUserId === id),
    toOption: ({ invigilatorUserId, invigilatorName, invigilatorEmail }) => ({
      id: invigilatorUserId,
      label: invigilatorName,
      detail: invigilatorEmail,
    }),
  }
}

/** Call when the form opens: the lookup must stay the same while it is shown. */
export function getAssignFields(user) {
  const isAdmin = getKnownRoles(user).includes(ROLES.ADMINISTRATOR)
  return [
    {
      name: 'invigilatorUserId',
      label: 'Invigilator',
      type: 'record',
      required: true,
      lookup: isAdmin ? allInvigilators : createKnownInvigilators(),
      hint: isAdmin
        ? 'Active users with the invigilator role. Someone with a duty at the same time is refused.'
        : 'People with a duty in a recent or upcoming exam. Ask an administrator to assign anyone else, as only they can see all users.',
      emptyText: isAdmin ? 'No matching invigilators.' : 'No matching people with a duty.',
    },
  ]
}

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
