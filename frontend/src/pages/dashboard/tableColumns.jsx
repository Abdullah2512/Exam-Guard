import RecordName from '../../components/records/RecordName.jsx'
import { foldLastColumn } from '../../components/ui/foldLastColumn.jsx'
import StatusBadge from '../../components/ui/StatusBadge.jsx'
import { describeAction, describeArea } from '../../features/audit/auditRules.js'
import { getExamPath } from '../../features/exams/examRules.js'
import { formatDate, formatTime } from '../../lib/format.js'

const sessionStatuses = {
  scheduled: { label: 'Scheduled', tone: 'info' },
  in_progress: { label: 'In progress', tone: 'success' },
}
const assignmentStatuses = {
  assigned: { label: 'Not confirmed', tone: 'warning' },
  confirmed: { label: 'Confirmed', tone: 'success' },
}

function renderStatus(statuses, status) {
  const { label, tone } = statuses[status] ?? { label: status, tone: 'info' }
  return <StatusBadge tone={tone}>{label}</StatusBadge>
}

const dateColumn = {
  key: 'date',
  header: 'Date',
  render: (row) => (
    <time dateTime={row.starts_at} className="block whitespace-nowrap">
      <span className="block font-medium">{formatDate(row.starts_at)}</span>
      <span className="mt-0.5 block text-xs text-ink-muted tabular-nums">
        {formatTime(row.starts_at)} to {formatTime(row.ends_at)}
      </span>
    </time>
  ),
}

const examColumn = {
  key: 'exam',
  header: 'Exam',
  className: 'w-full',
  render: (row) => (
    <RecordName to={getExamPath(row.exam_session_id ?? row.id)} detail={row.course_code}>
      {row.title}
    </RecordName>
  ),
}

export const sessionColumns = [
  dateColumn,
  ...foldLastColumn(examColumn, {
    key: 'status',
    header: 'Status',
    render: (row) => renderStatus(sessionStatuses, row.status),
  }),
]

const dutyExamColumn = {
  ...examColumn,
  render: (row) => (
    <RecordName to={getExamPath(row.exam_session_id)} detail={`Room ${row.room_code}`}>
      {row.title}
    </RecordName>
  ),
}

export const dutyColumns = [
  dateColumn,
  ...foldLastColumn(dutyExamColumn, {
    key: 'status',
    header: 'Duty',
    render: (row) => renderStatus(assignmentStatuses, row.assignment_status),
  }),
]

export const studentExamColumns = [
  dateColumn,
  ...foldLastColumn(examColumn, {
    key: 'seat',
    header: 'Seat',
    className: 'whitespace-nowrap',
    render: (row) =>
      row.seat_code ? (
        <>
          <p className="font-medium">Seat {row.seat_code}</p>
          <p className="mt-0.5 text-xs text-ink-muted">Room {row.room_code}</p>
        </>
      ) : (
        <span className="text-ink-muted">Not allocated</span>
      ),
  }),
]

const actionColumn = {
  key: 'action',
  header: 'Activity',
  className: 'w-full',
  render: (row) => (
    <>
      <p className="font-medium">{describeAction(row.action)}</p>
      <p className="mt-0.5 text-xs text-ink-muted">{describeArea(row.action)}</p>
    </>
  ),
}

export const activityColumns = foldLastColumn(actionColumn, {
  key: 'time',
  header: 'Time',
  className: 'whitespace-nowrap',
  render: (row) => (
    <time dateTime={row.eventAt} className="text-ink-muted tabular-nums">
      {formatDate(row.eventAt)}, {formatTime(row.eventAt)}
    </time>
  ),
})
