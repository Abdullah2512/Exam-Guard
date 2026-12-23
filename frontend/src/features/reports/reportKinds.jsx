import { Link } from 'react-router-dom'
import RecordName from '../../components/records/RecordName.jsx'
import { foldLastColumn } from '../../components/ui/foldLastColumn.jsx'
import RecordStatus from '../../components/ui/RecordStatus.jsx'
import StatusBadge from '../../components/ui/StatusBadge.jsx'
import { formatCode, formatDateTime, formatDay } from '../../lib/format.js'
import { getKnownRoles, ROLES } from '../auth/roles.js'
import { getExamPath } from '../exams/examRules.js'
import { formatTimeRange } from '../exams/examTime.js'
import { getGradebookPath } from '../results/resultRules.js'

export const REPORTS_PATH = '/reports'

const { ADMINISTRATOR, EXAM_COORDINATOR, MODERATOR, INSTRUCTOR } = ROLES

/** Counts rows by a status, as BarList items in order of first appearance. */
function countBy(rows, getCode) {
  const counts = new Map()
  for (const row of rows) counts.set(getCode(row), (counts.get(getCode(row)) ?? 0) + 1)
  return [...counts].map(([code, value]) => ({ label: formatCode(code), value }))
}

const sum = (rows, key) => rows.reduce((total, row) => total + row[key], 0)

const attendanceCounts = [
  ['presentCount', 'Present'],
  ['lateCount', 'Late'],
  ['absentCount', 'Absent'],
  ['excusedCount', 'Excused'],
]

const attendanceText = (row) => {
  const parts = attendanceCounts
    .filter(([key]) => row[key] > 0)
    .map(([key, label]) => `${label} ${row[key]}`)
  return parts.length > 0 ? parts.join(', ') : 'Not recorded'
}

const dateColumn = {
  key: 'date',
  header: 'Date',
  className: 'hidden @lg:table-cell',
  render: ({ startsAt, endsAt }) => (
    <time dateTime={startsAt} className="block whitespace-nowrap">
      <span className="block font-medium">{formatDay(startsAt)}</span>
      <span className="mt-0.5 block text-xs text-ink-muted tabular-nums">
        {formatTimeRange(startsAt, endsAt)}
      </span>
    </time>
  ),
}

const narrowDate = ({ startsAt, endsAt }) => (
  <p className="mt-1 text-xs @lg:hidden">
    {formatDay(startsAt)}, {formatTimeRange(startsAt, endsAt)}
  </p>
)

const seatsText = ({ seatedCount, enrolledCount }) => `${seatedCount} of ${enrolledCount} seated`

const scheduleColumns = [
  dateColumn,
  ...foldLastColumn(
    {
      key: 'exam',
      header: 'Exam',
      className: 'w-full',
      render: (row) => (
        <>
          <RecordName
            to={getExamPath(row.examSessionId)}
            detail={`${row.courseCode} ${row.courseTitle}, section ${row.sectionCode}, ${row.termCode}`}
          >
            {row.sessionTitle}
          </RecordName>
          {narrowDate(row)}
          <p className="mt-1 text-xs text-ink-muted">
            {row.rooms ? `Rooms: ${row.rooms}` : 'No rooms assigned'}
          </p>
          <p className="mt-1 text-xs @2xl:hidden">{seatsText(row)}</p>
          <p className="mt-1 text-xs @2xl:hidden">Attendance: {attendanceText(row)}</p>
        </>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: ({ sessionStatus }) => <RecordStatus status={sessionStatus} />,
    },
  ),
]
scheduleColumns.splice(
  2,
  0,
  {
    key: 'seats',
    header: 'Seats',
    className: 'hidden whitespace-nowrap tabular-nums @2xl:table-cell',
    render: seatsText,
  },
  {
    key: 'attendance',
    header: 'Attendance',
    className: 'hidden min-w-32 tabular-nums @2xl:table-cell',
    render: attendanceText,
  },
)

const getAwardColumns = (maxMarks) => {
  const totalText = ({ totalMarks, grade }) =>
    `${totalMarks} / ${maxMarks}, grade ${grade ?? 'not set'}`
  const [studentColumn, statusColumn] = foldLastColumn(
    {
      key: 'student',
      header: 'Student',
      className: 'w-full',
      render: (row) => (
        <>
          <RecordName detail={row.studentNumber}>{row.studentName}</RecordName>
          <p className="mt-1 text-xs tabular-nums @lg:hidden">{totalText(row)}</p>
          <p className="mt-1 text-xs @lg:hidden">
            Attendance: {formatCode(row.attendanceStatus).toLowerCase()}
          </p>
        </>
      ),
    },
    {
      key: 'status',
      header: 'Result',
      render: ({ resultStatus }) => <RecordStatus status={resultStatus} />,
    },
  )
  return [
    studentColumn,
    {
      key: 'total',
      header: 'Total and grade',
      className: 'hidden whitespace-nowrap tabular-nums @lg:table-cell',
      render: totalText,
    },
    {
      key: 'attendance',
      header: 'Attendance',
      className: 'hidden whitespace-nowrap @lg:table-cell',
      render: ({ attendanceStatus }) => formatCode(attendanceStatus),
    },
    statusColumn,
  ]
}

const incidentTones = { open: 'warning', under_review: 'info', resolved: 'success' }

const incidentColumns = foldLastColumn(
  {
    key: 'incident',
    header: 'Incident',
    className: 'w-full',
    render: (row) => (
      <>
        <RecordName
          detail={[row.courseCode, row.sessionTitle, row.roomCode && `room ${row.roomCode}`]
            .filter(Boolean)
            .join(', ')}
        >
          {formatCode(row.category)}
        </RecordName>
        <p className="mt-1.5 leading-6 wrap-anywhere whitespace-pre-line">{row.description}</p>
        {row.resolutionNotes && (
          <p className="mt-1.5 leading-6 wrap-anywhere whitespace-pre-line text-ink-muted">
            Resolution: {row.resolutionNotes}
          </p>
        )}
        <p className="mt-1.5 text-xs text-ink-muted">
          Reported by {row.reportedByName}, {formatDateTime(row.reportedAt)}
        </p>
      </>
    ),
  },
  {
    key: 'status',
    header: 'Status',
    render: ({ status }) => (
      <StatusBadge tone={incidentTones[status] ?? 'neutral'}>{formatCode(status)}</StatusBadge>
    ),
  },
)

const moderationColumns = foldLastColumn(
  {
    key: 'paper',
    header: 'Paper',
    className: 'w-full',
    render: (row) => (
      <>
        <RecordName detail={`${row.courseCode}, version ${row.versionNumber}`}>
          {row.paperTitle}
        </RecordName>
        {row.comments && (
          <p className="mt-1.5 leading-6 wrap-anywhere whitespace-pre-line">{row.comments}</p>
        )}
        <p className="mt-1.5 text-xs text-ink-muted">
          Reviewed by {row.moderatorName}, {formatDateTime(row.reviewedAt)}
        </p>
      </>
    ),
  },
  {
    key: 'decision',
    header: 'Decision',
    render: ({ decision }) => <RecordStatus status={decision} />,
  },
)

const dutyExamColumns = foldLastColumn(
  {
    key: 'invigilator',
    header: 'Invigilator',
    className: 'w-full',
    render: (row) => (
      <>
        <RecordName detail={row.invigilatorEmail}>{row.invigilatorName}</RecordName>
        <p className="mt-1.5">
          {row.sessionTitle}, {row.courseCode}
        </p>
        <p className="mt-0.5 text-xs text-ink-muted">
          Room {[row.roomCode, row.building].filter(Boolean).join(', ')}
        </p>
        {narrowDate(row)}
      </>
    ),
  },
  {
    key: 'status',
    header: 'Duty',
    render: ({ assignmentStatus }) => <RecordStatus status={assignmentStatus} />,
  },
)

/**
 * The backend's reports, with its rules from systemRoutes.js and
 * systemValidators.js. `filters` lists what each accepts; award lists need an
 * exam. getTables(data) -> { title, columns, rows, emptyText }[] and
 * getCharts(data) -> { title, description, items }[] (see BarList).
 */
export const reports = [
  {
    key: 'schedule',
    label: 'Exam schedule',
    title: 'Exam schedule and attendance',
    intro: 'Exams with their rooms, seats and attendance.',
    endpoint: 'exam-schedule',
    fileName: 'exam-schedule-attendance-report.csv',
    roles: [ADMINISTRATOR, EXAM_COORDINATOR],
    filters: ['academicTermId', 'examSessionId', 'from', 'to'],
    getTables: ({ rows }) => [
      {
        title: 'Exams',
        columns: scheduleColumns,
        rows: rows.map((row) => ({ ...row, id: row.examSessionId })),
        emptyText: 'No exams match these filters.',
      },
    ],
    getCharts: ({ rows }) => [
      {
        title: 'Exams by status',
        description: 'Number of exams in this report',
        items: countBy(rows, ({ sessionStatus }) => sessionStatus),
      },
      {
        title: 'Recorded attendance',
        description: 'Students across the exams in this report',
        emptyText: 'No attendance has been recorded for these exams.',
        items: attendanceCounts.map(([key, label]) => ({ label, value: sum(rows, key) })),
      },
    ],
  },
  {
    key: 'award-list',
    label: 'Award list',
    title: 'Award list',
    intro: 'Every calculated result of one exam, published or not.',
    endpoint: 'award-list',
    fileName: 'award-list-report.csv',
    roles: [ADMINISTRATOR, EXAM_COORDINATOR, MODERATOR, INSTRUCTOR],
    filters: ['examSessionId'],
    required: ['examSessionId'],
    getTables: ({ session, rows }) => [
      {
        title: session.title,
        description: (
          <>
            {session.courseCode} {session.courseTitle}, section {session.sectionCode},{' '}
            {session.termCode}, {formatDay(session.startsAt)}.{' '}
            <Link
              to={getGradebookPath(session.examSessionId)}
              className="text-teal hover:underline"
            >
              Open marks and results
            </Link>
          </>
        ),
        columns: getAwardColumns(session.paperMaxMarks),
        rows: rows.map((row) => ({ ...row, id: row.studentNumber })),
        emptyText: 'No results have been calculated for this exam yet.',
      },
    ],
    getCharts: () => [],
  },
  {
    key: 'incidents',
    label: 'Moderation and incidents',
    title: 'Moderation and incidents',
    intro: 'Incidents reported during exams, and decisions on exam papers.',
    endpoint: 'moderation-incidents',
    fileName: 'moderation-incident-report.csv',
    roles: [ADMINISTRATOR, EXAM_COORDINATOR, MODERATOR],
    filters: ['examSessionId', 'from', 'to'],
    getTables: ({ incidents, paperModerations }) => [
      {
        title: 'Incidents',
        columns: incidentColumns,
        rows: incidents,
        emptyText: 'No incidents match these filters.',
      },
      {
        title: 'Paper decisions',
        columns: moderationColumns,
        rows: paperModerations,
        emptyText: 'No paper decisions match these filters.',
      },
    ],
    getCharts: ({ incidents, paperModerations }) => [
      {
        title: 'Incidents by category',
        description: 'Number of incidents in this report',
        emptyText: 'No incidents match these filters.',
        items: countBy(incidents, ({ category }) => category),
      },
      {
        title: 'Paper decisions',
        description: 'Number of decisions in this report',
        emptyText: 'No paper decisions match these filters.',
        items: countBy(paperModerations, ({ decision }) => decision),
      },
    ],
  },
  {
    key: 'duties',
    label: 'Invigilator duties',
    title: 'Invigilator duties',
    intro: 'Who invigilates which exam and room.',
    endpoint: 'invigilator-duties',
    fileName: 'invigilator-duty-report.csv',
    roles: [ADMINISTRATOR, EXAM_COORDINATOR],
    filters: ['academicTermId', 'examSessionId'],
    getTables: ({ rows }) => [
      {
        title: 'Duties',
        columns: [dateColumn, ...dutyExamColumns],
        rows,
        emptyText: 'No duties match these filters.',
      },
    ],
    getCharts: ({ rows }) => [
      {
        title: 'Duties by status',
        description: 'Number of duties in this report',
        items: countBy(rows, ({ assignmentStatus }) => assignmentStatus),
      },
    ],
  },
]

export const getReportPath = (key) => `${REPORTS_PATH}/${key}`

export const canSeeReport = (report, user) =>
  getKnownRoles(user).some((role) => report.roles.includes(role))
