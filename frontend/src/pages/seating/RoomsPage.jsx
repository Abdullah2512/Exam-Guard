import { Plus } from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import FormDialog from '../../components/form/FormDialog.jsx'
import RecordList from '../../components/records/RecordList.jsx'
import RecordName from '../../components/records/RecordName.jsx'
import Button from '../../components/ui/Button.jsx'
import { foldLastColumn } from '../../components/ui/foldLastColumn.jsx'
import RecordStatus from '../../components/ui/RecordStatus.jsx'
import { useToast } from '../../components/ui/toastContext.js'
import { useAuth } from '../../features/auth/useAuth.js'
import { getExamAccess } from '../../features/exams/examRules.js'
import { getRoomPath, ROOM_STATUSES, roomFields } from '../../features/rooms/roomRules.js'
import { createRoom, fetchRooms } from '../../features/rooms/roomService.js'
import SeatingTabs from './SeatingTabs.jsx'

const [roomColumn, statusColumn] = foldLastColumn(
  {
    key: 'room',
    header: 'Room',
    className: 'w-full',
    render: ({ id, roomCode, name, building }) => (
      <RecordName to={getRoomPath(id)} detail={[name, building].filter(Boolean).join(', ')}>
        {roomCode}
      </RecordName>
    ),
  },
  { key: 'status', header: 'Status', render: ({ status }) => <RecordStatus status={status} /> },
)

const columns = [
  roomColumn,
  {
    key: 'capacity',
    header: 'Capacity',
    className: 'tabular-nums',
    render: ({ capacity }) => capacity,
  },
  {
    key: 'seats',
    header: 'Seats',
    className: 'hidden tabular-nums @md:table-cell',
    render: ({ seatCount }) => seatCount,
  },
  statusColumn,
]

const filters = [
  { name: 'status', label: 'Status', emptyLabel: 'Any status', options: ROOM_STATUSES },
]

export default function RoomsPage() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const showToast = useToast()
  const [creating, setCreating] = useState(false)
  const { canManage } = getExamAccess(user)

  return (
    <div className="space-y-6">
      <SeatingTabs />
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h2 className="text-2xl font-semibold tracking-tight">Rooms</h2>
        {canManage && (
          <Button onClick={() => setCreating(true)}>
            <Plus className="size-4" aria-hidden="true" />
            Create room
          </Button>
        )}
      </div>
      <RecordList
        caption="Rooms"
        fetchPage={fetchRooms}
        columns={columns}
        filters={filters}
        searchLabel="Search by code, name or building"
        emptyText="There are no rooms yet."
      />
      {creating && (
        <FormDialog
          title="Create room"
          description="You can add its seats next."
          fields={roomFields}
          submitLabel="Create room"
          onSubmit={async (values) => {
            const room = await createRoom({ ...values, capacity: Number(values.capacity) })
            showToast('Room created')
            navigate(getRoomPath(room.id))
          }}
          onClose={() => setCreating(false)}
        />
      )}
    </div>
  )
}
