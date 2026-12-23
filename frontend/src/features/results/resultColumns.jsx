import { Link } from 'react-router-dom'
import RecordName from '../../components/records/RecordName.jsx'
import { foldLastColumn } from '../../components/ui/foldLastColumn.jsx'
import RecordStatus from '../../components/ui/RecordStatus.jsx'
import { formatDateTime } from '../../lib/format.js'
import { formatTotal, getResultPath } from './resultRules.js'

const totalColumn = {
  key: 'total',
  header: 'Total and grade',
  className: 'whitespace-nowrap tabular-nums',
  render: (result) => (
    <>
      <p className="font-medium">{formatTotal(result)}</p>
      <p className="mt-0.5 text-xs text-ink-muted">Grade {result.grade ?? 'not set'}</p>
    </>
  ),
}

/** Columns for the signed-in student's own results. */
export const myResultColumns = [
  ...foldLastColumn(
    {
      key: 'exam',
      header: 'Exam',
      className: 'w-full',
      render: (result) => (
        <RecordName
          to={getResultPath(result.id)}
          detail={`${result.courseCode} ${result.courseTitle}`}
        >
          {result.sessionTitle}
        </RecordName>
      ),
    },
    totalColumn,
  ),
  {
    key: 'published',
    header: 'Published',
    className: 'hidden whitespace-nowrap @lg:table-cell',
    render: ({ publishedAt }) => formatDateTime(publishedAt),
  },
]

/** Columns for staff lists. `getExamPath` links each result's exam. */
export function getResultColumns(getExamPath) {
  const [studentColumn, statusColumn] = foldLastColumn(
    {
      key: 'student',
      header: 'Student',
      className: 'w-full',
      render: (result) => (
        <>
          <RecordName to={getResultPath(result.id)} detail={result.studentNumber}>
            {result.studentName}
          </RecordName>
          <p className="mt-1 text-xs @2xl:hidden">
            {result.sessionTitle}, {result.courseCode}
          </p>
          <p className="mt-1 text-xs tabular-nums @md:hidden">
            {formatTotal(result)}, grade {result.grade ?? 'not set'}
          </p>
        </>
      ),
    },
    { key: 'status', header: 'Status', render: ({ status }) => <RecordStatus status={status} /> },
  )
  return [
    studentColumn,
    {
      key: 'exam',
      header: 'Exam',
      className: 'hidden min-w-48 @2xl:table-cell',
      render: ({ examSessionId, sessionTitle, courseCode }) => (
        <>
          <Link to={getExamPath(examSessionId)} className="wrap-anywhere text-teal hover:underline">
            {sessionTitle}
          </Link>
          <p className="mt-0.5 text-xs text-ink-muted">{courseCode}</p>
        </>
      ),
    },
    { ...totalColumn, className: `hidden @md:table-cell ${totalColumn.className}` },
    statusColumn,
  ]
}
