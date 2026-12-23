import { Plus } from 'lucide-react'
import { useCallback, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import FormDialog from '../../components/form/FormDialog.jsx'
import DetailHeader from '../../components/records/DetailHeader.jsx'
import RecordName from '../../components/records/RecordName.jsx'
import Button from '../../components/ui/Button.jsx'
import DataTable from '../../components/ui/DataTable.jsx'
import { foldLastColumn } from '../../components/ui/foldLastColumn.jsx'
import LoadState from '../../components/ui/LoadState.jsx'
import Panel from '../../components/ui/Panel.jsx'
import RecordStatus from '../../components/ui/RecordStatus.jsx'
import { useToast } from '../../components/ui/toastContext.js'
import { useAuth } from '../../features/auth/useAuth.js'
import { getExamPath, isOpen } from '../../features/exams/examRules.js'
import { formatTimeRange } from '../../features/exams/examTime.js'
import {
  DUTY_STATUSES,
  getAssignFields,
  INVIGILATION_PATH,
  statusFields,
} from '../../features/invigilation/dutyRules.js'
import {
  assignInvigilator,
  fetchExamDuties,
  updateDuty,
} from '../../features/invigilation/invigilationService.js'
import { useApiData } from '../../hooks/useApiData.js'
import { formatDay } from '../../lib/format.js'

const [personColumn, statusColumn] = foldLastColumn(
  {
    key: 'invigilator',
    header: 'Invigilator',
    className: 'w-full',
    render: ({ invigilatorName, invigilatorEmail }) => (
      <RecordName detail={invigilatorEmail}>{invigilatorName}</RecordName>
    ),
  },
  {
    key: 'status',
    header: 'Duty',
    render: ({ assignmentStatus }) => <RecordStatus status={assignmentStatus} />,
  },
)

export default function ExamInvigilatorsPage() {
  const { examId } = useParams()
  const { user } = useAuth()
  const navigate = useNavigate()
  const showToast = useToast()
  const [dialog, setDialog] = useState(null) // { room, fields } to assign, or { duty }

  const fetchThis = useCallback(() => fetchExamDuties(examId), [examId])
  const { data: exam, error, isLoading, reload } = useApiData(fetchThis)

  function closeDialog() {
    setDialog(null)
    reload()
  }

  function finish(message) {
    closeDialog()
    showToast(message)
  }

  if (!exam || error) {
    return (
      <div className="border bg-surface">
        <LoadState label="Loading invigilators" error={error} onRetry={reload} />
        {error && (
          <div className="px-5 pb-5">
            <Button variant="secondary" onClick={() => navigate(INVIGILATION_PATH)}>
              Back to invigilation
            </Button>
          </div>
        )}
      </div>
    )
  }

  const canAssign = isOpen(exam)
  const columns = [personColumn, statusColumn]
  // A duty can still be marked as completed after the exam, but not after a cancellation.
  if (exam.status !== 'cancelled') {
    columns.push({
      key: 'change',
      header: <span className="sr-only">Change status</span>,
      render: (duty) => (
        <button
          type="button"
          aria-label={`Change duty status of ${duty.invigilatorName}`}
          onClick={() => setDialog({ duty })}
          className="text-left font-medium text-teal hover:underline @md:whitespace-nowrap"
        >
          Change status
        </button>
      ),
    })
  }

  return (
    <div className="space-y-6" aria-busy={isLoading}>
      <DetailHeader
        backTo={INVIGILATION_PATH}
        backLabel="Invigilation"
        title={exam.title}
        subtitle={`${formatDay(exam.startsAt)}, ${formatTimeRange(exam.startsAt, exam.endsAt)}`}
        status={exam.status}
      />

      {exam.rooms.length === 0 && (
        <p className="border bg-surface p-5 leading-6">
          No rooms are assigned to this exam yet, and invigilators are assigned to a room.{' '}
          <Link to={getExamPath(examId)} className="font-medium text-teal hover:underline">
            {canAssign ? 'Assign a room on the exam page' : 'View exam'}
          </Link>
        </p>
      )}
      {exam.rooms.map((room) => (
        <Panel
          key={room.roomId}
          title={`Room ${room.roomCode}`}
          description={[room.name, room.building].filter(Boolean).join(', ')}
        >
          {room.invigilators.length > 0 ? (
            <DataTable
              caption={`Invigilators in room ${room.roomCode}`}
              columns={columns}
              rows={room.invigilators}
            />
          ) : (
            <p className="p-5 text-ink-muted">No invigilator is assigned to this room yet.</p>
          )}
          {canAssign && (
            <div className="border-t p-5">
              <Button
                variant="secondary"
                aria-label={`Assign invigilator to room ${room.roomCode}`}
                onClick={() => setDialog({ room, fields: getAssignFields(user) })}
              >
                <Plus className="size-4" aria-hidden="true" />
                Assign invigilator
              </Button>
            </div>
          )}
        </Panel>
      ))}

      {dialog?.room && (
        <FormDialog
          title={`Assign invigilator to room ${dialog.room.roomCode}`}
          fields={dialog.fields}
          submitLabel="Assign invigilator"
          duplicateText="This person already has a duty in this room. If it was cancelled, change its status instead."
          onSubmit={async ({ invigilatorUserId }) => {
            await assignInvigilator(examId, { roomId: dialog.room.roomId, invigilatorUserId })
            finish('Invigilator assigned')
          }}
          onClose={closeDialog}
        />
      )}
      {dialog?.duty && (
        <FormDialog
          title={`Change duty status of ${dialog.duty.invigilatorName}`}
          fields={statusFields}
          initialValues={{ assignmentStatus: dialog.duty.assignmentStatus }}
          submitLabel="Save changes"
          editing
          onSubmit={async ({ assignmentStatus }) => {
            await updateDuty(dialog.duty.id, assignmentStatus)
            const { label } = DUTY_STATUSES.find(({ value }) => value === assignmentStatus)
            finish(`Duty marked as ${label.toLowerCase()}`)
          }}
          onClose={closeDialog}
        />
      )}
    </div>
  )
}
