import { getKnownRoles, ROLES } from '../auth/roles.js'

export const RESULTS_PATH = '/results'
export const ALL_RESULTS_PATH = `${RESULTS_PATH}/all`
export const MY_RESULTS_PATH = `${RESULTS_PATH}/mine`
export const GRACE_PATH = `${RESULTS_PATH}/grace-marks`
export const RECHECKING_PATH = `${RESULTS_PATH}/rechecking`

export const getResultPath = (id) => `${RESULTS_PATH}/${id}`
export const getGradebookPath = (examId) => `${RESULTS_PATH}/exams/${examId}`
export const getMarksPath = (examId, enrollmentId) =>
  `${getGradebookPath(examId)}/students/${enrollmentId}`

// Allowed values from backend/utils/gradingValidators.js.
export const RESULT_STATUSES = [
  { value: 'draft', label: 'Draft' },
  { value: 'submitted', label: 'Submitted' },
  { value: 'under_moderation', label: 'Under moderation' },
  { value: 'revision_required', label: 'Revision required' },
  { value: 'approved', label: 'Approved' },
  { value: 'published', label: 'Published' },
]

/** What the user's roles allow, following gradingRoutes.js. */
export function getResultAccess(user) {
  const roles = getKnownRoles(user)
  const has = (...wanted) => wanted.some((role) => roles.includes(role))
  const isAdministrator = has(ROLES.ADMINISTRATOR)
  const isInstructor = has(ROLES.INSTRUCTOR)
  const seesEveryResult = has(ROLES.ADMINISTRATOR, ROLES.EXAM_COORDINATOR, ROLES.MODERATOR)
  return {
    isAdministrator,
    isInstructor,
    seesEveryResult,
    isStaff: seesEveryResult || isInstructor,
    isStudent: has(ROLES.STUDENT),
    // Instructors may grade only offerings they are assigned to; see fetchCanGrade.
    canGrade: isAdministrator || isInstructor,
    canModerate: has(ROLES.ADMINISTRATOR, ROLES.MODERATOR),
    canPublish: has(ROLES.ADMINISTRATOR, ROLES.EXAM_COORDINATOR),
    canSeeGrace: has(ROLES.ADMINISTRATOR, ROLES.INSTRUCTOR, ROLES.MODERATOR),
    // The API does not let moderators read exams, only their results.
    canOpenExams: has(ROLES.ADMINISTRATOR, ROLES.EXAM_COORDINATOR, ROLES.INSTRUCTOR),
  }
}

/** Marks can change only while there is no result yet, or it is in one of these. */
export const isEditable = (result) =>
  !result || result.status === 'draft' || result.status === 'revision_required'

/** Rounds as the backend does, which also hides floating-point noise in sums. */
export const round2 = (number) => Math.round((number + Number.EPSILON) * 100) / 100

export const formatTotal = ({ totalMarks, paperMaxMarks }) => `${totalMarks} / ${paperMaxMarks}`

export const sumMarks = (marks) =>
  round2(marks.reduce((sum, { marksAwarded }) => sum + marksAwarded, 0))

/** The percentage behind the grade, calculated as calculateGrade in the backend does. */
export const getPercentage = ({ totalMarks, paperMaxMarks }) =>
  paperMaxMarks > 0 ? round2((totalMarks / paperMaxMarks) * 100) : 0

/** Checks a mark typed as text by the API's rules. Returns a message if refused. */
export function validateAward(text, maxMarks) {
  if (!/^\d+(\.\d{1,2})?$/.test(text.trim())) {
    return 'Enter 0 or more, with at most two decimal places.'
  }
  return Number(text) > maxMarks ? `The most this question allows is ${maxMarks}.` : undefined
}

const byStudentNumber = (a, b) =>
  (a.studentNumber ?? '').localeCompare(b.studentNumber ?? '', undefined, { numeric: true })

// The API calculates results for these; others only count if they have a result.
const GRADED_ENROLLMENTS = ['enrolled', 'completed']

/** One row per student: their marks, result if calculated, and attendance if known. */
export function buildRows({ enrollments, results, marks, attendance }) {
  const students = new Map()
  for (const { id, studentNumber, givenName, familyName, status } of enrollments) {
    if (GRADED_ENROLLMENTS.includes(status)) {
      students.set(id, { id, studentNumber, studentName: `${givenName} ${familyName}` })
    }
  }
  for (const { enrollmentId, studentNumber, studentName } of [...results, ...marks]) {
    if (!students.has(enrollmentId)) {
      students.set(enrollmentId, { id: enrollmentId, studentNumber, studentName })
    }
  }
  return [...students.values()].sort(byStudentNumber).map((student) => {
    const own = marks.filter(({ enrollmentId }) => enrollmentId === student.id)
    return {
      ...student,
      marks: own,
      marksTotal: sumMarks(own),
      result: results.find(({ enrollmentId }) => enrollmentId === student.id) ?? null,
      attendance:
        attendance.find(({ enrollmentId }) => enrollmentId === student.id)?.attendanceStatus ?? null,
    }
  })
}

/** What calculating again would make a result's total: its marks plus any applied grace marks. */
export const getExpectedTotal = ({ graceMarks = 0, paperMaxMarks }, marksTotal) =>
  graceMarks > 0 ? Math.min(paperMaxMarks, round2(marksTotal + graceMarks)) : marksTotal

/** Whether an unfinished result no longer equals its question marks and grace marks. */
export const isOutOfDate = ({ result, marksTotal }) =>
  Boolean(result) &&
  isEditable(result) &&
  result.totalMarks !== getExpectedTotal(result, marksTotal)

const PAGE_SIZE = 20

/** Serves rows already loaded to a RecordList, as its `fetchPage`. */
export const createRowPager =
  (rows) =>
  async ({ page, search = '', status }) => {
    const words = search.toLowerCase().split(/\s+/)
    const matches = rows.filter(({ studentName, studentNumber, result }) => {
      const text = `${studentName} ${studentNumber}`.toLowerCase()
      return (
        words.every((word) => text.includes(word)) &&
        (!status || (result?.status ?? 'none') === status)
      )
    })
    return {
      items: matches.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE),
      meta: {
        page,
        limit: PAGE_SIZE,
        total: matches.length,
        totalPages: Math.max(1, Math.ceil(matches.length / PAGE_SIZE)),
      },
    }
  }

export const countStudents = (count) => `${count} ${count === 1 ? 'student' : 'students'}`
export const countResults = (count) => `${count} ${count === 1 ? 'result' : 'results'}`
