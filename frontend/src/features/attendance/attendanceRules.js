import { INVIGILATION_PATH } from '../invigilation/dutyRules.js'

export const getAttendancePath = (examId) => `${INVIGILATION_PATH}/${examId}/attendance`

// Allowed values from backend/utils/examOpsValidators.js.
export const ATTENDANCE_STATUSES = [
  { value: 'present', label: 'Present' },
  { value: 'late', label: 'Late' },
  { value: 'absent', label: 'Absent' },
  { value: 'excused', label: 'Excused' },
]

export const MAX_NOTE = 1000

const getStored = ({ attendance }) => ({
  status: attendance?.attendanceStatus ?? '',
  notes: attendance?.notes ?? '',
})

/** What the form shows for a student: the stored attendance with any `edits`. */
export const getEntry = (student, edits) => ({ ...getStored(student), ...edits[student.id] })

/** The students whose entry differs from what is stored, as the API wants them. */
export function getChanges(students, edits) {
  return students.flatMap((student) => {
    const stored = getStored(student)
    const { status, notes } = getEntry(student, edits)
    if (!status || (status === stored.status && notes.trim() === stored.notes)) return []
    return [{ enrollmentId: student.id, attendanceStatus: status, notes: notes.trim() }]
  })
}

export const countByStatus = (students, edits) =>
  [...ATTENDANCE_STATUSES, { value: '', label: 'Not marked' }].map(({ value, label }) => [
    label,
    students.filter((student) => getEntry(student, edits).status === value).length,
  ])
