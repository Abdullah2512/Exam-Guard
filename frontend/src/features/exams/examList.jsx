import RecordName from '../../components/records/RecordName.jsx'
import { foldLastColumn } from '../../components/ui/foldLastColumn.jsx'
import RecordStatus from '../../components/ui/RecordStatus.jsx'
import { formatDay } from '../../lib/format.js'
import { termLookup } from '../academic/lookups.js'
import { EXAM_STATUSES } from './examRules.js'
import { formatTimeRange } from './examTime.js'

const createExamColumn = (getPath) => ({
  key: 'exam',
  header: 'Exam',
  className: 'w-full',
  render: (exam) => (
    <>
      <RecordName
        to={getPath(exam.id)}
        detail={`${exam.courseCode} ${exam.courseTitle}, section ${exam.sectionCode}`}
      >
        {exam.title}
      </RecordName>
      <time dateTime={exam.startsAt} className="mt-1 block text-xs @lg:hidden">
        {formatDay(exam.startsAt)}, {formatTimeRange(exam.startsAt, exam.endsAt)}
      </time>
    </>
  ),
})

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

const statusColumn = {
  key: 'status',
  header: 'Status',
  render: ({ status }) => <RecordStatus status={status} />,
}

/** Exams linked to `getPath(examId)`. `lastColumn` replaces the status. */
export const getExamColumns = (getPath, lastColumn = statusColumn) => [
  dateColumn,
  ...foldLastColumn(createExamColumn(getPath), lastColumn),
]

/** Midnight at the start of today, or `offset` days from it, less `early` ms. */
function getMidnight(offset = 0, early = 0) {
  const date = new Date()
  date.setHours(0, 0, 0, 0)
  date.setDate(date.getDate() + offset)
  return new Date(date.getTime() - early).toISOString()
}

/**
 * The API always lists the earliest exam first, so the list starts at today
 * unless other dates are chosen. An empty `from` lifts that limit.
 */
const datesFilter = {
  name: 'dates',
  label: 'Dates',
  emptyLabel: 'Today onwards',
  options: [
    { value: 'today', label: 'Today' },
    { value: 'past', label: 'Before today' },
    { value: 'all', label: 'All dates' },
  ],
  toParams(value) {
    if (value === 'today') return { to: getMidnight(1, 1) }
    return value === 'past' ? { from: '', to: getMidnight(0, 1) } : { from: '' }
  },
}

/** The same for marking, which starts from exams held up to today. */
const heldFilter = {
  name: 'dates',
  label: 'Dates',
  emptyLabel: 'Up to today',
  options: [
    { value: 'today', label: 'Today' },
    { value: 'later', label: 'After today' },
    { value: 'all', label: 'All dates' },
  ],
  toParams(value) {
    if (value === 'today') return { from: getMidnight() }
    return value === 'later' ? { from: getMidnight(1), to: '' } : { to: '' }
  },
}

const statusFilter = {
  name: 'status',
  label: 'Status',
  emptyLabel: 'Any status',
  options: EXAM_STATUSES,
}

const termFilter = {
  name: 'academicTermId',
  label: 'Term',
  emptyLabel: 'All terms',
  lookup: termLookup,
}

const createFilters = (dates) => ({ canManage }) =>
  canManage ? [dates, statusFilter, termFilter] : [dates, statusFilter]

/** Filters for an exam list. Only those who manage exams see several terms at once. */
export const getExamFilters = createFilters(datesFilter)
export const getHeldExamFilters = createFilters(heldFilter)

/** The list's starting point, for `baseParams`; keep the result in useMemo. */
export const getUpcomingParams = () => ({ from: getMidnight() })
export const getHeldParams = () => ({ to: getMidnight(1, 1) })
