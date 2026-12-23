import { useCallback, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import FormDialog from '../../components/form/FormDialog.jsx'
import DetailHeader from '../../components/records/DetailHeader.jsx'
import DetailList from '../../components/records/DetailList.jsx'
import Button from '../../components/ui/Button.jsx'
import LoadState from '../../components/ui/LoadState.jsx'
import Panel from '../../components/ui/Panel.jsx'
import { useToast } from '../../components/ui/toastContext.js'
import { getAttendancePath } from '../../features/attendance/attendanceRules.js'
import { useAuth } from '../../features/auth/useAuth.js'
import {
  getEditFields,
  noteField,
  timeZoneNote,
  toExamChanges,
} from '../../features/exams/examFields.js'
import { ExamHistoryPanel, InvigilatorsPanel, RoomsPanel } from '../../features/exams/ExamRecords.jsx'
import {
  EXAMS_PATH,
  getExamAccess,
  getTransitions,
  isOpen,
} from '../../features/exams/examRules.js'
import { fetchExam, updateExam } from '../../features/exams/examService.js'
import { formatDuration, formatTimeRange, toTimeValues } from '../../features/exams/examTime.js'
import { INCIDENTS_PATH } from '../../features/incidents/incidentRules.js'
import { getInvigilationPath } from '../../features/invigilation/dutyRules.js'
import { getPaperPath } from '../../features/papers/paperRules.js'
import { useApiData } from '../../hooks/useApiData.js'
import { formatDay } from '../../lib/format.js'

const noteFields = [noteField]

function getDetails(exam, { isStaff, canSeePaper }) {
  const { startsAt, endsAt, seat } = exam
  const details = [
    ['Date', formatDay(startsAt)],
    ['Time', formatTimeRange(startsAt, endsAt)],
    ['Duration', formatDuration(startsAt, endsAt)],
    ['Section', exam.sectionCode],
    ['Term', exam.termCode],
  ]
  if (canSeePaper) {
    details.push([
      'Exam paper',
      <Link
        key="paper"
        to={`${getPaperPath(exam.paperId)}?version=${exam.paperVersionNumber}`}
        className="text-teal hover:underline"
      >
        {exam.paperTitle}, version {exam.paperVersionNumber}
      </Link>,
    ])
  }
  if (!isStaff) {
    details.push(['Your seat', seat ? `${seat.seatCode}, room ${seat.roomCode}` : 'Not allocated yet'])
  }
  return details
}

export default function ExamPage() {
  const { examId } = useParams()
  const { user } = useAuth()
  const navigate = useNavigate()
  const showToast = useToast()
  const [dialog, setDialog] = useState(null) // 'edit', or a status change

  const fetchThis = useCallback(() => fetchExam(examId, user), [examId, user])
  const { data: exam, error, isLoading, reload } = useApiData(fetchThis)

  function closeDialog() {
    setDialog(null)
    // Someone else may have changed the exam, which is one reason for a refusal.
    reload()
  }

  function finish(message) {
    closeDialog()
    showToast(message)
  }

  if (!exam || error) {
    return (
      <div className="border bg-surface">
        <LoadState label="Loading exam" error={error} onRetry={reload} />
        {error && (
          <div className="px-5 pb-5">
            <Button variant="secondary" onClick={() => navigate(EXAMS_PATH)}>
              Back to exams
            </Button>
          </div>
        )}
      </div>
    )
  }

  const access = getExamAccess(user)
  const canChange = access.canManage && isOpen(exam)
  const transitions = access.canManage ? getTransitions(exam) : []

  return (
    <div className="space-y-6" aria-busy={isLoading}>
      <DetailHeader
        backTo={EXAMS_PATH}
        backLabel="Exams"
        title={exam.title}
        subtitle={`${exam.courseCode} ${exam.courseTitle}`}
        status={exam.status}
      >
        {canChange && <Button onClick={() => setDialog('edit')}>Edit exam</Button>}
        {transitions.map((transition) => (
          <Button
            key={transition.status}
            variant={transition.variant ?? 'secondary'}
            onClick={() => setDialog(transition)}
          >
            {transition.label}
          </Button>
        ))}
      </DetailHeader>

      <Panel title="Schedule">
        <DetailList items={getDetails(exam, access)} />
      </Panel>
      <RoomsPanel
        exam={exam}
        isStaff={access.isStaff}
        canSeeRooms={access.canSeeRooms}
        canChange={canChange}
        onChange={reload}
      />
      {exam.invigilators && (
        <InvigilatorsPanel
          invigilators={exam.invigilators}
          managePath={access.canManage ? getInvigilationPath(examId) : undefined}
        />
      )}
      {access.canSeeRooms && exam.status !== 'cancelled' && (
        <Panel title="On the day">
          <div className="flex flex-wrap gap-x-6 gap-y-3 p-5">
            <Link to={getAttendancePath(examId)} className="font-medium text-teal hover:underline">
              Mark attendance
            </Link>
            <Link
              to={`${INCIDENTS_PATH}?examSessionId=${examId}`}
              className="font-medium text-teal hover:underline"
            >
              View and report incidents
            </Link>
          </div>
        </Panel>
      )}
      {exam.history && <ExamHistoryPanel history={exam.history} />}

      {dialog === 'edit' && (
        <FormDialog
          title="Edit exam"
          description={`${timeZoneNote} A new time must suit the section, rooms and invigilators.`}
          fields={getEditFields(exam)}
          initialValues={{
            title: exam.title,
            paperVersionId: exam.paperVersionId,
            ...toTimeValues(exam),
          }}
          submitLabel="Save changes"
          editing
          onSubmit={async (values, changes) => {
            await updateExam(examId, toExamChanges(values, changes))
            finish('Exam updated')
          }}
          onClose={closeDialog}
        />
      )}
      {dialog?.status && (
        <FormDialog
          title={dialog.label}
          description={dialog.description}
          fields={noteFields}
          submitLabel={dialog.label}
          onSubmit={async ({ reason }) => {
            await updateExam(examId, { status: dialog.status, reason })
            finish(dialog.done)
          }}
          onClose={closeDialog}
        />
      )}
    </div>
  )
}
