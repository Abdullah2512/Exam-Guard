import { Link } from 'react-router-dom'
import RecordName from '../../components/records/RecordName.jsx'
import Button from '../../components/ui/Button.jsx'
import DataTable from '../../components/ui/DataTable.jsx'
import Panel from '../../components/ui/Panel.jsx'
import { getRoomPath } from '../rooms/roomRules.js'
import SeatMap from '../rooms/SeatMap.jsx'
import { getStudentName } from './seatingRules.js'

const actionClasses = 'font-medium hover:underline'

/** One room of the plan. `onChange` and `onRemove` are set for those who may edit it. */
export function RoomSeatingPanel({ room, enrolledIds, onChange, onRemove }) {
  const { roomCode, name, building, capacity, seats, allocations } = room

  const columns = [
    {
      key: 'seat',
      header: 'Seat',
      className: 'min-w-20 font-medium wrap-anywhere @md:min-w-28',
      render: ({ seatCode }) => seatCode,
    },
    {
      key: 'student',
      header: 'Student',
      className: 'w-full',
      render: ({ studentName, studentNumber, enrollmentId }) => (
        <>
          <RecordName detail={studentNumber}>{studentName}</RecordName>
          {enrolledIds && !enrolledIds.has(enrollmentId) && (
            <p className="mt-1 text-xs text-danger">No longer enrolled in this course</p>
          )}
        </>
      ),
    },
  ]
  if (onChange) {
    columns.push({
      key: 'actions',
      header: <span className="sr-only">Actions</span>,
      render: (allocation) => (
        <div className="flex flex-col items-end gap-2 whitespace-nowrap @lg:flex-row @lg:gap-5">
          <button
            type="button"
            aria-label={`Change seat of ${allocation.studentName}`}
            onClick={() => onChange(allocation)}
            className={`${actionClasses} text-teal`}
          >
            Change seat
          </button>
          <button
            type="button"
            aria-label={`Remove ${allocation.studentName} from seat ${allocation.seatCode}`}
            onClick={() => onRemove(allocation)}
            className={`${actionClasses} text-danger`}
          >
            Remove
          </button>
        </div>
      ),
    })
  }

  return (
    <Panel
      title={`Room ${roomCode}`}
      description={`${[name, building].filter(Boolean).join(', ')}. ${allocations.length} seated, capacity ${capacity}.`}
    >
      {seats.length > 0 ? (
        <SeatMap seats={seats} takenIds={new Set(allocations.map(({ seatId }) => seatId))} />
      ) : (
        <p className="p-5 text-ink-muted">
          This room has no seats yet.{' '}
          {onChange && (
            <Link to={getRoomPath(room.roomId)} className="font-medium text-teal hover:underline">
              Add seats to {roomCode}
            </Link>
          )}
        </p>
      )}
      {allocations.length > 0 && (
        <div className="border-t">
          <DataTable caption={`Students in room ${roomCode}`} columns={columns} rows={allocations} />
        </div>
      )}
    </Panel>
  )
}

export function UnseatedPanel({ students, canAllocate, onAllocate }) {
  const columns = [
    {
      key: 'student',
      header: 'Student',
      className: 'w-full',
      render: (student) => (
        <RecordName detail={student.studentNumber}>{getStudentName(student)}</RecordName>
      ),
    },
  ]
  if (canAllocate) {
    columns.push({
      key: 'allocate',
      header: <span className="sr-only">Allocate</span>,
      render: (student) => (
        <Button
          variant="secondary"
          aria-label={`Choose seat for ${getStudentName(student)}`}
          onClick={() => onAllocate(student)}
          className="whitespace-nowrap"
        >
          Choose seat
        </Button>
      ),
    })
  }

  return (
    <Panel title="Students without a seat">
      <div className="max-h-120 overflow-y-auto">
        <DataTable caption="Students without a seat" columns={columns} rows={students} />
      </div>
    </Panel>
  )
}
