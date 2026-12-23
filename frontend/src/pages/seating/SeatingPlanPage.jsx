import { useCallback, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import FormDialog from '../../components/form/FormDialog.jsx'
import DetailHeader from '../../components/records/DetailHeader.jsx'
import DetailList from '../../components/records/DetailList.jsx'
import Button from '../../components/ui/Button.jsx'
import ConfirmDialog from '../../components/ui/ConfirmDialog.jsx'
import LoadState from '../../components/ui/LoadState.jsx'
import Panel from '../../components/ui/Panel.jsx'
import SeatMeter from '../../components/ui/SeatMeter.jsx'
import { useToast } from '../../components/ui/toastContext.js'
import { useAuth } from '../../features/auth/useAuth.js'
import { getExamAccess, getExamPath, isOpen } from '../../features/exams/examRules.js'
import { formatTimeRange } from '../../features/exams/examTime.js'
import { SEATING_PATH } from '../../features/rooms/roomRules.js'
import { RoomSeatingPanel, UnseatedPanel } from '../../features/seating/SeatingRecords.jsx'
import {
  countOpenSeats,
  createSeatLookup,
  describeAllocations,
  getSeat,
  getSeatingPrintPath,
  getStudentName,
  getUnseated,
  planAllocations,
  SEATING_ORDERS,
} from '../../features/seating/seatingRules.js'
import {
  allocateSeats,
  changeSeat,
  fetchSeatingPlan,
  removeAllocation,
} from '../../features/seating/seatingService.js'
import { useApiData } from '../../hooks/useApiData.js'
import { formatDay } from '../../lib/format.js'

const orderFields = [
  { name: 'order', label: 'Seating order', type: 'select', required: true, options: SEATING_ORDERS },
]

const getSeatFields = (rooms, currentRoomId) => [
  {
    name: 'seatId',
    label: 'Seat',
    type: 'record',
    required: true,
    lookup: createSeatLookup(rooms, currentRoomId),
    hint: 'Only free seats in rooms with space are listed.',
    emptyText: 'No matching free seats.',
  },
]

export default function SeatingPlanPage() {
  const { examId } = useParams()
  const { user } = useAuth()
  const navigate = useNavigate()
  const showToast = useToast()
  // { type: 'all' }, or 'allocate' with a student, 'change' or 'remove' with an
  // allocation. The seat fields are built on opening, as pickers need them stable.
  const [dialog, setDialog] = useState(null)

  const fetchThis = useCallback(() => fetchSeatingPlan(examId, getExamAccess(user)), [examId, user])
  const { data: plan, error, isLoading, reload } = useApiData(fetchThis)

  function closeDialog() {
    setDialog(null)
    // Someone else may have taken a seat, which is one reason for a refusal.
    reload()
  }

  function finish(message) {
    closeDialog()
    showToast(message)
  }

  if (!plan || error) {
    return (
      <div className="border bg-surface">
        <LoadState label="Loading seating plan" error={error} onRetry={reload} />
        {error && (
          <div className="px-5 pb-5">
            <Button variant="secondary" onClick={() => navigate(SEATING_PATH)}>
              Back to seating plans
            </Button>
          </div>
        )}
      </div>
    )
  }

  const { rooms, students, allocations } = plan
  const { canManage } = getExamAccess(user)
  const canChange = canManage && isOpen(plan)
  const unseated = students ? getUnseated(plan) : []
  const openSeats = countOpenSeats(rooms)
  const canAllocate = canChange && openSeats > 0
  const enrolledIds = students && new Set(students.map(({ id }) => id))

  return (
    <div className="space-y-6" aria-busy={isLoading}>
      <DetailHeader
        backTo={SEATING_PATH}
        backLabel="Seating plans"
        title={plan.title}
        subtitle={`${plan.courseCode} ${plan.courseTitle}, section ${plan.sectionCode}`}
        status={plan.status}
      >
        {canAllocate && unseated.length > 0 && (
          <Button onClick={() => setDialog({ type: 'all' })}>Allocate seats</Button>
        )}
        {allocations.length > 0 && (
          <Button variant="secondary" onClick={() => navigate(getSeatingPrintPath(examId))}>
            Print plan or attendance sheet
          </Button>
        )}
      </DetailHeader>

      <Panel title="Seating overview">
        <DetailList
          items={[
            ['Date', formatDay(plan.startsAt)],
            ['Time', formatTimeRange(plan.startsAt, plan.endsAt)],
            [
              'Students seated',
              students ? (
                <SeatMeter
                  key="meter"
                  allocated={students.length - unseated.length}
                  total={students.length}
                />
              ) : (
                allocations.length
              ),
            ],
            ['Free seats', openSeats],
          ]}
        />
        <div className="border-t p-5 leading-6">
          {rooms.length === 0 && <p className="mb-2">No rooms are assigned to this exam yet.</p>}
          {canChange && rooms.length > 0 && unseated.length > openSeats && (
            <p className="mb-2">
              There are more students without a seat than free seats. Assign another room, or add
              seats to a room that has fewer than its capacity.
            </p>
          )}
          <Link to={getExamPath(examId)} className="font-medium text-teal hover:underline">
            {canChange ? 'Manage rooms on the exam page' : 'View exam'}
          </Link>
        </div>
      </Panel>

      {unseated.length > 0 && (
        <UnseatedPanel
          students={unseated}
          canAllocate={canAllocate}
          onAllocate={(student) =>
            setDialog({ type: 'allocate', student, fields: getSeatFields(rooms) })
          }
        />
      )}
      {rooms.map((room) => (
        <RoomSeatingPanel
          key={room.roomId}
          room={room}
          enrolledIds={enrolledIds}
          onChange={
            canChange
              ? (allocation) =>
                  setDialog({
                    type: 'change',
                    allocation,
                    fields: getSeatFields(rooms, allocation.roomId),
                  })
              : undefined
          }
          onRemove={(allocation) => setDialog({ type: 'remove', allocation })}
        />
      ))}

      {dialog?.type === 'all' && (
        <FormDialog
          title="Allocate seats"
          description={describeAllocations(plan)}
          fields={orderFields}
          initialValues={{ order: SEATING_ORDERS[0].value }}
          submitLabel="Allocate seats"
          onSubmit={async ({ order }) => {
            const planned = planAllocations(plan, order)
            await allocateSeats(
              examId,
              planned.map(({ enrollmentId, roomId, seatId }) => ({ enrollmentId, roomId, seatId })),
            )
            finish(planned.length === 1 ? '1 seat allocated' : `${planned.length} seats allocated`)
          }}
          onClose={closeDialog}
        />
      )}
      {dialog?.type === 'allocate' && (
        <FormDialog
          title={`Choose seat for ${getStudentName(dialog.student)}`}
          fields={dialog.fields}
          submitLabel="Allocate seat"
          onSubmit={async ({ seatId }) => {
            await allocateSeats(examId, [
              { enrollmentId: dialog.student.id, ...getSeat(rooms, seatId) },
            ])
            finish('Seat allocated')
          }}
          onClose={closeDialog}
        />
      )}
      {dialog?.type === 'change' && (
        <FormDialog
          title={`Change seat of ${dialog.allocation.studentName}`}
          description={`Now in seat ${dialog.allocation.seatCode}, room ${dialog.allocation.roomCode}.`}
          fields={dialog.fields}
          submitLabel="Change seat"
          onSubmit={async ({ seatId }) => {
            await changeSeat(examId, dialog.allocation.id, getSeat(rooms, seatId))
            finish('Seat changed')
          }}
          onClose={closeDialog}
        />
      )}
      {dialog?.type === 'remove' && (
        <ConfirmDialog
          title={`Remove ${dialog.allocation.studentName} from seat ${dialog.allocation.seatCode}?`}
          confirmLabel="Remove from seat"
          onConfirm={async () => {
            await removeAllocation(examId, dialog.allocation.id)
            finish('Seat freed')
          }}
          onClose={closeDialog}
        >
          <p>The student will have no seat for this exam until you allocate another one.</p>
        </ConfirmDialog>
      )}
    </div>
  )
}
