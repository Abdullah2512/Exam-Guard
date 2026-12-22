import StatusBadge from '../../components/ui/StatusBadge.jsx'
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

/** On very narrow panels, shows the last column's content under the main one. */
function foldLastColumn(mainColumn, lastColumn) {
  return [
    {
      ...mainColumn,
      render: (row) => (
        <>
          {mainColumn.render(row)}
          <div className="mt-2 @xs:hidden">{lastColumn.render(row)}</div>
        </>
      ),
    },
    { ...lastColumn, className: `hidden @xs:table-cell ${lastColumn.className ?? ''}` },
  ]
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
    <>
      <p className="font-medium wrap-anywhere">{row.title}</p>
      {row.course_code && <p className="mt-0.5 text-xs text-ink-muted">{row.course_code}</p>}
    </>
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
    <>
      <p className="font-medium wrap-anywhere">{row.title}</p>
      <p className="mt-0.5 text-xs text-ink-muted">Room {row.room_code}</p>
    </>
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

/** Audit codes such as "auth.login_failed" are shown as "Login failed" and "Auth". */
function humanize(code) {
  const words = code.replaceAll('_', ' ')
  return words.charAt(0).toUpperCase() + words.slice(1)
}

const actionColumn = {
  key: 'action',
  header: 'Activity',
  className: 'w-full',
  render: (row) => (
    <>
      <p className="font-medium">{humanize(row.action.split('.').at(-1))}</p>
      <p className="mt-0.5 text-xs text-ink-muted">{humanize(row.action.split('.')[0])}</p>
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
