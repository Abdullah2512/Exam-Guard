import { useCallback, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import FormDialog from '../../components/form/FormDialog.jsx'
import DetailHeader from '../../components/records/DetailHeader.jsx'
import DetailList from '../../components/records/DetailList.jsx'
import Button from '../../components/ui/Button.jsx'
import ConfirmDialog from '../../components/ui/ConfirmDialog.jsx'
import LoadState from '../../components/ui/LoadState.jsx'
import Panel from '../../components/ui/Panel.jsx'
import { useToast } from '../../components/ui/toastContext.js'
import { useAuth } from '../../features/auth/useAuth.js'
import { getExamAccess } from '../../features/exams/examRules.js'
import {
  getBulkSeatFields,
  getNewSeatTest,
  planSeats,
  roomFields,
  ROOMS_PATH,
  seatFields,
} from '../../features/rooms/roomRules.js'
import {
  createSeats,
  deleteSeat,
  fetchRoomWithSeats,
  updateRoom,
  updateSeat,
} from '../../features/rooms/roomService.js'
import SeatMap from '../../features/rooms/SeatMap.jsx'
import { useApiData } from '../../hooks/useApiData.js'

const toSeatBody = ({ seatNumber, ...values }) => ({
  ...values,
  ...(seatNumber === undefined ? {} : { seatNumber: seatNumber === '' ? null : Number(seatNumber) }),
})

function describeSeats({ seats, capacity }) {
  if (seats.length === 0) return 'Students can be seated here once the room has seats.'
  const usable = Math.min(seats.length, capacity)
  if (seats.length === capacity) return `${seats.length} seats, which matches the capacity.`
  return `${seats.length} ${seats.length === 1 ? 'seat' : 'seats'} for a capacity of ${capacity}, so one exam can use at most ${usable}.`
}

export default function RoomPage() {
  const { roomId } = useParams()
  const { user } = useAuth()
  const navigate = useNavigate()
  const showToast = useToast()
  const [dialog, setDialog] = useState(null)
  const [selectedId, setSelectedId] = useState(null)

  const fetchThis = useCallback(() => fetchRoomWithSeats(roomId), [roomId])
  const { data: room, error, isLoading, reload } = useApiData(fetchThis)

  const closeDialog = () => setDialog(null)

  function finish(message) {
    closeDialog()
    showToast(message)
    reload()
  }

  if (!room || error) {
    return (
      <div className="border bg-surface">
        <LoadState label="Loading room" error={error} onRetry={reload} />
        {error && (
          <div className="px-5 pb-5">
            <Button variant="secondary" onClick={() => navigate(ROOMS_PATH)}>
              Back to rooms
            </Button>
          </div>
        )}
      </div>
    )
  }

  const { canManage } = getExamAccess(user)
  const isActive = room.status === 'active'
  const selected = room.seats.find(({ id }) => id === selectedId)

  return (
    <div className="space-y-6" aria-busy={isLoading}>
      <DetailHeader
        backTo={ROOMS_PATH}
        backLabel="Rooms"
        title={room.roomCode}
        subtitle={room.name}
        status={room.status}
      >
        {canManage && (
          <>
            <Button onClick={() => setDialog('edit')}>Edit room</Button>
            <Button variant="secondary" onClick={() => setDialog('status')}>
              {isActive ? 'Deactivate' : 'Reactivate'}
            </Button>
          </>
        )}
      </DetailHeader>

      <Panel title="Room details">
        <DetailList
          items={[
            ['Building', room.building ?? 'Not set'],
            ['Capacity', room.capacity],
          ]}
        />
      </Panel>

      <Panel title="Seats" description={describeSeats(room)}>
        {room.seats.length > 0 && (
          <SeatMap
            seats={room.seats}
            selectedId={selected?.id}
            onSelect={canManage ? setSelectedId : undefined}
          />
        )}
        {canManage && (
          <div className="flex flex-wrap items-center gap-3 border-t p-5 first:border-t-0">
            {selected ? (
              <>
                <p className="mr-auto font-medium wrap-anywhere">Seat {selected.seatCode}</p>
                <Button variant="secondary" onClick={() => setDialog('edit-seat')}>
                  Edit seat
                </Button>
                <Button variant="danger" onClick={() => setDialog('delete-seat')}>
                  Delete seat
                </Button>
              </>
            ) : (
              <>
                <Button variant="secondary" onClick={() => setDialog('add-seats')}>
                  Add rows of seats
                </Button>
                <Button variant="secondary" onClick={() => setDialog('add-seat')}>
                  Add one seat
                </Button>
                {room.seats.length > 0 && (
                  <p className="text-ink-muted">Select a seat to edit or delete it.</p>
                )}
              </>
            )}
          </div>
        )}
      </Panel>

      {dialog === 'edit' && (
        <FormDialog
          title="Edit room"
          fields={roomFields}
          initialValues={{
            roomCode: room.roomCode,
            name: room.name,
            building: room.building ?? '',
            capacity: String(room.capacity),
          }}
          submitLabel="Save changes"
          editing
          onSubmit={async (_, changes) => {
            const body = 'capacity' in changes ? { ...changes, capacity: Number(changes.capacity) } : changes
            await updateRoom(roomId, body)
            finish('Room updated')
          }}
          onClose={closeDialog}
        />
      )}
      {dialog === 'status' && (
        <ConfirmDialog
          title={`${isActive ? 'Deactivate' : 'Reactivate'} room ${room.roomCode}?`}
          confirmLabel={isActive ? 'Deactivate' : 'Reactivate'}
          variant={isActive ? 'danger' : 'primary'}
          onConfirm={async () => {
            await updateRoom(roomId, { status: isActive ? 'inactive' : 'active' })
            finish(isActive ? 'Room deactivated' : 'Room reactivated')
          }}
          onClose={closeDialog}
        >
          <p>
            {isActive
              ? 'It can no longer be assigned to exams. Exams already using it keep it, so move those yourself if the room is unavailable.'
              : 'It can be assigned to exams again.'}
          </p>
        </ConfirmDialog>
      )}
      {dialog === 'add-seats' && (
        <FormDialog
          title="Add rows of seats"
          fields={getBulkSeatFields(room.seats)}
          submitLabel="Add seats"
          onSubmit={async (values) => {
            await createSeats(roomId, planSeats(values).filter(getNewSeatTest(room.seats)))
            finish('Seats added')
          }}
          onClose={closeDialog}
        />
      )}
      {dialog === 'add-seat' && (
        <FormDialog
          title="Add one seat"
          fields={seatFields}
          submitLabel="Add seat"
          onSubmit={async (values) => {
            await createSeats(roomId, [toSeatBody(values)])
            finish('Seat added')
          }}
          onClose={closeDialog}
        />
      )}
      {dialog === 'edit-seat' && selected && (
        <FormDialog
          title={`Edit seat ${selected.seatCode}`}
          description="Seating plans that use this seat show the new code."
          fields={seatFields}
          initialValues={{
            seatCode: selected.seatCode,
            rowLabel: selected.rowLabel ?? '',
            seatNumber: String(selected.seatNumber ?? ''),
          }}
          submitLabel="Save changes"
          editing
          onSubmit={async (_, changes) => {
            await updateSeat(roomId, selected.id, toSeatBody(changes))
            finish('Seat updated')
          }}
          onClose={closeDialog}
        />
      )}
      {dialog === 'delete-seat' && selected && (
        <ConfirmDialog
          title={`Delete seat ${selected.seatCode}?`}
          confirmLabel="Delete seat"
          onConfirm={async () => {
            await deleteSeat(roomId, selected.id)
            finish('Seat deleted')
          }}
          onClose={closeDialog}
        >
          <p>
            This cannot be undone. A seat that has ever been allocated to a student for an exam
            cannot be deleted unless that allocation is removed first.
          </p>
        </ConfirmDialog>
      )}
    </div>
  )
}
