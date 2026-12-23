import { Plus } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import FormDialog from '../../components/form/FormDialog.jsx'
import HistoryPanel, { HistoryNote } from '../../components/records/HistoryPanel.jsx'
import Button from '../../components/ui/Button.jsx'
import ConfirmDialog from '../../components/ui/ConfirmDialog.jsx'
import DataTable from '../../components/ui/DataTable.jsx'
import { foldLastColumn } from '../../components/ui/foldLastColumn.jsx'
import Panel from '../../components/ui/Panel.jsx'
import RecordStatus from '../../components/ui/RecordStatus.jsx'
import { useToast } from '../../components/ui/toastContext.js'
import { formatDay } from '../../lib/format.js'
import { getSeatingPath } from '../seating/seatingRules.js'
import { roomFields } from './examFields.js'
import { assignRoom, removeRoom } from './examService.js'
import { formatTimeRange } from './examTime.js'

const linkClasses = 'font-medium text-teal hover:underline'

const roomColumn = {
  key: 'room',
  header: 'Room',
  className: 'w-full',
  render: ({ roomCode, name, building }) => (
    <>
      <p className="font-medium wrap-anywhere">{roomCode}</p>
      <p className="mt-0.5 text-xs wrap-anywhere text-ink-muted">
        {[name, building].filter(Boolean).join(', ')}
      </p>
    </>
  ),
}

const seatsColumn = {
  key: 'seats',
  header: 'Seats allocated',
  className: 'whitespace-nowrap tabular-nums',
  render: ({ allocatedSeats, capacity }) => `${allocatedSeats} of ${capacity}`,
}

/** `canChange` adds the controls for assigning and removing rooms. */
export function RoomsPanel({ exam, isStaff, canSeeRooms, canChange, onChange }) {
  const showToast = useToast()
  const [dialog, setDialog] = useState(null) // 'assign', or the room to remove

  const closeDialog = () => setDialog(null)

  function finish(message) {
    closeDialog()
    showToast(message)
    onChange()
  }

  const removeColumn = {
    key: 'remove',
    header: <span className="sr-only">Remove</span>,
    render: (room) => (
      <button
        type="button"
        aria-label={`Remove room ${room.roomCode}`}
        onClick={() => setDialog(room)}
        className="font-medium text-danger hover:underline"
      >
        Remove
      </button>
    ),
  }
  const columns = isStaff ? foldLastColumn(roomColumn, seatsColumn) : [roomColumn]

  return (
    <Panel title="Rooms">
      {exam.rooms.length > 0 ? (
        <DataTable
          caption="Rooms"
          columns={canChange ? [...columns, removeColumn] : columns}
          rows={exam.rooms}
        />
      ) : (
        <p className="p-5 text-ink-muted">No rooms are assigned yet.</p>
      )}
      {(canChange || canSeeRooms) && (
        <div className="flex flex-wrap items-center gap-x-6 gap-y-3 border-t p-5">
          {canChange && (
            <Button variant="secondary" onClick={() => setDialog('assign')}>
              <Plus className="size-4" aria-hidden="true" />
              Assign room
            </Button>
          )}
          {canSeeRooms && (
            <Link to={getSeatingPath(exam.id)} className={linkClasses}>
              View seating plan
            </Link>
          )}
        </div>
      )}

      {dialog === 'assign' && (
        <FormDialog
          title="Assign room"
          fields={roomFields}
          submitLabel="Assign room"
          onSubmit={async (values) => {
            await assignRoom(exam.id, values)
            finish('Room assigned')
          }}
          onClose={closeDialog}
        />
      )}
      {dialog?.roomId && (
        <ConfirmDialog
          title={`Remove room ${dialog.roomCode}?`}
          confirmLabel="Remove room"
          onConfirm={async () => {
            await removeRoom(exam.id, dialog.roomId)
            finish('Room removed')
          }}
          onClose={closeDialog}
        >
          <p>
            The exam will no longer use this room. A room that has seats allocated or invigilators
            assigned for this exam cannot be removed.
          </p>
        </ConfirmDialog>
      )}
    </Panel>
  )
}

const invigilatorColumns = foldLastColumn(
  {
    key: 'invigilator',
    header: 'Invigilator',
    className: 'w-full',
    render: ({ invigilatorName, invigilatorEmail, roomCode }) => (
      <>
        <p className="font-medium wrap-anywhere">{invigilatorName}</p>
        <p className="mt-0.5 text-xs wrap-anywhere text-ink-muted">
          Room {roomCode}, {invigilatorEmail}
        </p>
      </>
    ),
  },
  {
    key: 'status',
    header: 'Duty',
    render: ({ assignmentStatus }) => <RecordStatus status={assignmentStatus} />,
  },
)

/** `managePath` links to the page where invigilators are assigned. */
export function InvigilatorsPanel({ invigilators, managePath }) {
  return (
    <Panel title="Invigilators">
      {invigilators.length > 0 ? (
        <DataTable caption="Invigilators" columns={invigilatorColumns} rows={invigilators} />
      ) : (
        <p className="p-5 text-ink-muted">No invigilators are assigned yet.</p>
      )}
      {managePath && (
        <div className="border-t p-5">
          <Link to={managePath} className={linkClasses}>
            Manage invigilators
          </Link>
        </div>
      )}
    </Panel>
  )
}

const editedFields = { title: 'title', paperVersionId: 'exam paper' }

function describeChange({ eventType, details }, roomCodes) {
  switch (eventType) {
    case 'created':
      return 'Scheduled'
    case 'schedule_changed':
      return 'Rescheduled'
    case 'room_changed':
      return `Room ${roomCodes.get(details.roomId) ?? ''} ${details.action}`
    default: {
      const names = (details.updatedFields ?? []).map((name) => editedFields[name] ?? name)
      return names.length > 0 ? `Changed ${names.join(' and ')}` : 'Updated'
    }
  }
}

const formatSchedule = (startsAt, endsAt) =>
  `${formatDay(startsAt)}, ${formatTimeRange(startsAt, endsAt)}`

export function ExamHistoryPanel({ history }) {
  // The API names a room only in the entry that assigned it.
  const roomCodes = new Map(
    history.filter(({ details }) => details.roomCode).map(({ details }) => [details.roomId, details.roomCode]),
  )

  function renderChange(entry) {
    const { eventType, details, reason } = entry
    return (
      <>
        {eventType === 'status_changed' ? (
          <RecordStatus status={details.newStatus} />
        ) : (
          <p className="font-medium wrap-anywhere">{describeChange(entry, roomCodes)}</p>
        )}
        {eventType === 'schedule_changed' && (
          <p className="mt-1 leading-6 text-ink-muted">
            From {formatSchedule(details.previousStartsAt, details.previousEndsAt)}
            <br />
            To {formatSchedule(details.newStartsAt, details.newEndsAt)}
          </p>
        )}
        <HistoryNote>{reason}</HistoryNote>
      </>
    )
  }

  return <HistoryPanel title="Exam history" history={history} renderChange={renderChange} />
}
