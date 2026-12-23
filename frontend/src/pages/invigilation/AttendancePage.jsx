import { useCallback, useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { getControlClasses } from '../../components/form/controlClasses.js'
import SelectField from '../../components/form/SelectField.jsx'
import DetailHeader from '../../components/records/DetailHeader.jsx'
import DetailList from '../../components/records/DetailList.jsx'
import Alert from '../../components/ui/Alert.jsx'
import Button from '../../components/ui/Button.jsx'
import LoadState from '../../components/ui/LoadState.jsx'
import Panel from '../../components/ui/Panel.jsx'
import { useToast } from '../../components/ui/toastContext.js'
import {
  ATTENDANCE_STATUSES,
  countByStatus,
  getChanges,
  getEntry,
  MAX_NOTE,
} from '../../features/attendance/attendanceRules.js'
import { fetchExamStudents, saveAttendance } from '../../features/attendance/attendanceService.js'
import { useAuth } from '../../features/auth/useAuth.js'
import { getExamAccess, getExamPath } from '../../features/exams/examRules.js'
import { formatTimeRange } from '../../features/exams/examTime.js'
import { useApiData } from '../../hooks/useApiData.js'
import { formatDay } from '../../lib/format.js'

function Student({ student, entry, disabled, onChange }) {
  const { studentName, studentNumber, roomCode, seatCode, attendance } = student
  const classes = getControlClasses()

  return (
    <li className="grid gap-3 px-5 py-3.5 not-first:border-t @xl:grid-cols-[1fr_9rem_minmax(0,14rem)] @xl:items-center">
      <div className="min-w-0">
        <p className="font-medium wrap-anywhere">{studentName}</p>
        <p className="mt-0.5 text-xs text-ink-muted">
          {studentNumber}, {seatCode ? `seat ${seatCode}, room ${roomCode}` : 'no seat'}
        </p>
      </div>
      <select
        aria-label={`Attendance of ${studentName}`}
        value={entry.status}
        disabled={disabled}
        onChange={(event) => onChange({ status: event.target.value })}
        className={classes}
      >
        {/* The API cannot clear attendance once it is marked. */}
        {!attendance && <option value="">Not marked</option>}
        {ATTENDANCE_STATUSES.map(({ value, label }) => (
          <option key={value} value={value}>
            {label}
          </option>
        ))}
      </select>
      <input
        type="text"
        aria-label={`Note about ${studentName}`}
        placeholder="Note"
        maxLength={MAX_NOTE}
        value={entry.notes}
        disabled={disabled || !entry.status}
        onChange={(event) => onChange({ notes: event.target.value })}
        className={`pr-3 placeholder:text-ink-muted ${classes}`}
      />
    </li>
  )
}

export default function AttendancePage() {
  const { examId } = useParams()
  const { user } = useAuth()
  const navigate = useNavigate()
  const showToast = useToast()
  const [edits, setEdits] = useState({}) // { [enrollment id]: { status?, notes? } }
  const [roomCode, setRoomCode] = useState('')
  const [isSaving, setIsSaving] = useState(false)
  const [saveError, setSaveError] = useState(null)

  const fetchThis = useCallback(() => fetchExamStudents(examId, getExamAccess(user)), [examId, user])
  const { data: exam, error, isLoading, reload } = useApiData(fetchThis)

  const changes = exam ? getChanges(exam.students, edits) : []
  const hasChanges = changes.length > 0

  // Closing or refreshing the tab would lose what was marked but not saved.
  useEffect(() => {
    if (!hasChanges) return undefined
    const warn = (event) => event.preventDefault()
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [hasChanges])

  if (!exam || error) {
    return (
      <div className="border bg-surface">
        <LoadState label="Loading attendance" error={error} onRetry={reload} />
        {error && (
          <div className="px-5 pb-5">
            <Button variant="secondary" onClick={() => navigate(getExamPath(examId))}>
              Back to exam
            </Button>
          </div>
        )}
      </div>
    )
  }

  const { students } = exam
  const { canManage } = getExamAccess(user)
  const isCancelled = exam.status === 'cancelled'
  const rooms = [...new Set(students.map((student) => student.roomCode).filter(Boolean))]
  const shown = roomCode ? students.filter((student) => student.roomCode === roomCode) : students
  const unmarked = shown.filter((student) => !getEntry(student, edits).status)

  const edit = (ids, change) =>
    setEdits((current) => ({
      ...current,
      ...Object.fromEntries(ids.map((id) => [id, { ...current[id], ...change }])),
    }))

  async function handleSave() {
    setIsSaving(true)
    setSaveError(null)
    try {
      await saveAttendance(examId, changes)
      showToast(`Attendance saved for ${changes.length} ${changes.length === 1 ? 'student' : 'students'}`)
      reload()
    } catch (failure) {
      setSaveError(failure.message)
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <div className="space-y-6" aria-busy={isLoading}>
      <DetailHeader
        backTo={getExamPath(examId)}
        backLabel="Exam"
        title={`Attendance: ${exam.title}`}
        subtitle={`${exam.courseCode}, section ${exam.sectionCode}, ${formatDay(exam.startsAt)}, ${formatTimeRange(exam.startsAt, exam.endsAt)}`}
        status={exam.status}
      />

      {isCancelled && (
        <p className="border bg-surface p-5 text-ink-muted">
          This exam was cancelled, so attendance cannot be marked.
        </p>
      )}

      <Panel title="Summary">
        <DetailList items={countByStatus(students, edits)} />
      </Panel>

      {rooms.length > 1 && (
        <div className="max-w-xs">
          <SelectField
            label="Room"
            emptyLabel="All rooms"
            options={rooms.map((code) => ({ value: code, label: code }))}
            value={roomCode}
            onChange={(event) => setRoomCode(event.target.value)}
          />
        </div>
      )}

      <Panel
        title="Students"
        description={
          canManage ? 'Everyone enrolled in this section.' : 'Everyone with a seat in this exam.'
        }
      >
        {shown.length > 0 ? (
          <ul>
            {shown.map((student) => (
              <Student
                key={student.id}
                student={student}
                entry={getEntry(student, edits)}
                disabled={isCancelled || isSaving}
                onChange={(change) => edit([student.id], change)}
              />
            ))}
          </ul>
        ) : (
          <p className="p-5 text-ink-muted">
            {canManage
              ? 'No students are enrolled in this section.'
              : 'No students have a seat in this exam yet.'}
          </p>
        )}
        {!isCancelled && shown.length > 0 && (
          <div className="sticky bottom-0 border-t bg-surface p-5">
            {saveError && <Alert className="mb-4">{saveError}</Alert>}
            <div className="flex flex-wrap items-center gap-3">
              <Button loading={isSaving} disabled={!hasChanges} onClick={handleSave}>
                Save attendance
              </Button>
              {unmarked.length > 0 && (
                <Button
                  variant="secondary"
                  disabled={isSaving}
                  onClick={() => edit(unmarked.map(({ id }) => id), { status: 'present' })}
                >
                  Mark the other {unmarked.length} present
                </Button>
              )}
              {hasChanges && !isSaving && (
                <p className="text-ink-muted">{changes.length} not saved yet</p>
              )}
            </div>
          </div>
        )}
      </Panel>
    </div>
  )
}
