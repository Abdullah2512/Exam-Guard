import { useState } from 'react'
import { Link } from 'react-router-dom'
import RecordName from '../../components/records/RecordName.jsx'
import Button from '../../components/ui/Button.jsx'
import ConfirmDialog from '../../components/ui/ConfirmDialog.jsx'
import DataTable from '../../components/ui/DataTable.jsx'
import LoadState from '../../components/ui/LoadState.jsx'
import Panel from '../../components/ui/Panel.jsx'
import RecordStatus from '../../components/ui/RecordStatus.jsx'
import { useToast } from '../../components/ui/toastContext.js'
import { getAttendancePath } from '../../features/attendance/attendanceRules.js'
import { getExamPath } from '../../features/exams/examRules.js'
import { formatTimeRange } from '../../features/exams/examTime.js'
import { canConfirm, isUpcoming } from '../../features/invigilation/dutyRules.js'
import { fetchMyDuties, updateDuty } from '../../features/invigilation/invigilationService.js'
import { useApiData } from '../../hooks/useApiData.js'
import { formatDay } from '../../lib/format.js'

const formatRoom = ({ roomCode, building }) => [`Room ${roomCode}`, building].filter(Boolean).join(', ')
const formatWhen = ({ startsAt, endsAt }) =>
  `${formatDay(startsAt)}, ${formatTimeRange(startsAt, endsAt)}`

function getColumns(onConfirm) {
  const renderStatus = (duty) => (
    <div className="flex flex-col items-start gap-3 whitespace-nowrap">
      <RecordStatus status={duty.assignmentStatus} />
      {canConfirm(duty) && (
        <Button
          variant="secondary"
          aria-label={`Confirm duty for ${duty.sessionTitle}`}
          onClick={() => onConfirm(duty)}
        >
          Confirm duty
        </Button>
      )}
      {isUpcoming(duty) && (
        <Link
          to={getAttendancePath(duty.examSessionId)}
          aria-label={`Mark attendance for ${duty.sessionTitle}`}
          className="font-medium text-teal hover:underline"
        >
          Mark attendance
        </Link>
      )}
    </div>
  )

  return [
    {
      key: 'duty',
      header: 'Exam',
      className: 'w-full',
      render: (duty) => (
        <>
          {/* The API closes the exam to someone whose duty is cancelled. */}
          <RecordName
            to={duty.assignmentStatus === 'cancelled' ? null : getExamPath(duty.examSessionId)}
            detail={formatRoom(duty)}
          >
            {duty.sessionTitle}
          </RecordName>
          <time dateTime={duty.startsAt} className="mt-1 block text-xs">
            {formatWhen(duty)}
          </time>
          {duty.sessionStatus === 'cancelled' && (
            <p className="mt-1 text-xs text-danger">Exam cancelled</p>
          )}
          <div className="mt-3 @md:hidden">{renderStatus(duty)}</div>
        </>
      ),
    },
    {
      key: 'status',
      header: 'Duty',
      className: 'hidden @md:table-cell',
      render: renderStatus,
    },
  ]
}

function DutyPanel({ title, duties, emptyText, onConfirm }) {
  return (
    <Panel title={title}>
      {duties.length > 0 ? (
        <DataTable caption={title} columns={getColumns(onConfirm)} rows={duties} />
      ) : (
        <p className="p-5 text-ink-muted">{emptyText}</p>
      )}
    </Panel>
  )
}

export default function MyDuties() {
  const showToast = useToast()
  const [confirming, setConfirming] = useState(null)
  const { data: duties, error, isLoading, reload } = useApiData(fetchMyDuties)

  function closeDialog() {
    setConfirming(null)
    reload()
  }

  return (
    <section aria-labelledby="duties-heading" className="space-y-6" aria-busy={isLoading}>
      <h2 id="duties-heading" className="text-2xl font-semibold tracking-tight">
        My duties
      </h2>
      {!duties || error ? (
        <div className="border bg-surface">
          <LoadState label="Loading your duties" error={error} onRetry={reload} />
        </div>
      ) : (
        <>
          <DutyPanel
            title="Current and upcoming"
            duties={duties.filter(isUpcoming)}
            emptyText="You have no upcoming duties. An exam coordinator assigns invigilators to rooms."
            onConfirm={setConfirming}
          />
          <DutyPanel
            title="Finished and cancelled"
            duties={duties.filter((duty) => !isUpcoming(duty)).reverse()}
            emptyText="You have no earlier duties."
          />
        </>
      )}
      {confirming && (
        <ConfirmDialog
          title="Confirm this duty?"
          confirmLabel="Confirm duty"
          variant="primary"
          onConfirm={async () => {
            await updateDuty(confirming.id, 'confirmed')
            closeDialog()
            showToast('Duty confirmed')
          }}
          onClose={closeDialog}
        >
          <p className="font-medium wrap-anywhere">{confirming.sessionTitle}</p>
          <p>{formatWhen(confirming)}</p>
          <p>{formatRoom(confirming)}</p>
          <p className="mt-3 text-ink-muted">
            To withdraw after confirming, contact an exam coordinator.
          </p>
        </ConfirmDialog>
      )}
    </section>
  )
}
