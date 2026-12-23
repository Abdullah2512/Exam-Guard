import { useMemo } from 'react'
import { Navigate } from 'react-router-dom'
import RecordList from '../../components/records/RecordList.jsx'
import RecordName from '../../components/records/RecordName.jsx'
import { foldLastColumn } from '../../components/ui/foldLastColumn.jsx'
import RecordStatus from '../../components/ui/RecordStatus.jsx'
import { offeringLookup } from '../../features/academic/lookups.js'
import { useAuth } from '../../features/auth/useAuth.js'
import { getExamColumns, getHeldExamFilters, getHeldParams } from '../../features/exams/examList.jsx'
import { getExamAccess } from '../../features/exams/examRules.js'
import { fetchExams } from '../../features/exams/examService.js'
import { getResultColumns, myResultColumns } from '../../features/results/resultColumns.jsx'
import {
  ALL_RESULTS_PATH,
  getGradebookPath,
  getResultAccess,
  MY_RESULTS_PATH,
  RESULT_STATUSES,
} from '../../features/results/resultRules.js'
import { fetchMyResults, fetchResults } from '../../features/results/resultService.js'
import { formatDateTime } from '../../lib/format.js'
import ResultsTabs from './ResultsTabs.jsx'

function ResultsListPage({ title, intro, ...list }) {
  return (
    <div className="space-y-6">
      <ResultsTabs />
      <div>
        <h2 className="text-2xl font-semibold tracking-tight">{title}</h2>
        <p className="mt-1 leading-6 text-ink-muted">{intro}</p>
      </div>
      {/* The key gives each list its own state. */}
      <RecordList key={title} caption={title} {...list} />
    </div>
  )
}

const examColumns = getExamColumns(getGradebookPath)

function ExamResultsPage() {
  const { user } = useAuth()
  const access = getExamAccess(user)
  const baseParams = useMemo(() => getHeldParams(), [])

  return (
    <ResultsListPage
      title="Results by exam"
      intro={
        access.scope === 'invigilated'
          ? 'You also invigilate, so the server lists the exams you invigilate, not those you teach. Results you have already calculated are under All results.'
          : 'Open an exam to see its marks, results and statistics.'
      }
      fetchPage={fetchExams}
      baseParams={baseParams}
      columns={examColumns}
      filters={getHeldExamFilters(access)}
      searchLabel="Search by title or course"
      emptyText="No exams have been held yet."
    />
  )
}

/** The module's first page depends on what the user's roles can open. */
export function ResultsHomePage() {
  const { user } = useAuth()
  const { isStaff, canOpenExams } = getResultAccess(user)
  if (canOpenExams) return <ExamResultsPage />
  return <Navigate to={isStaff ? ALL_RESULTS_PATH : MY_RESULTS_PATH} replace />
}

const resultColumns = getResultColumns(getGradebookPath)
const resultFilters = [
  { name: 'status', label: 'Status', emptyLabel: 'Any status', options: RESULT_STATUSES },
  {
    name: 'courseOfferingId',
    label: 'Course offering',
    emptyLabel: 'All offerings',
    lookup: offeringLookup,
  },
]

export function AllResultsPage() {
  const { user } = useAuth()
  const { seesEveryResult } = getResultAccess(user)

  return (
    <ResultsListPage
      title="All results"
      intro={
        seesEveryResult
          ? 'Every calculated result, most recently changed first.'
          : 'Calculated results of the courses you teach, most recently changed first.'
      }
      fetchPage={fetchResults}
      columns={resultColumns}
      filters={resultFilters}
      emptyText="No results have been calculated yet."
    />
  )
}

export function MyResultsPage() {
  return (
    <ResultsListPage
      title="My results"
      intro="Your published results. A result appears here once the examination office publishes it."
      fetchPage={fetchMyResults}
      columns={myResultColumns}
      emptyText="None of your results have been published yet."
    />
  )
}

const getRequestColumns = (kind) => {
  const [requestColumn, statusColumn] = foldLastColumn(
    {
      key: 'request',
      header: 'Request',
      className: 'w-full',
      render: (request) => (
        <RecordName
          to={`${kind.path}/${request.id}`}
          detail={`${request.courseCode}, ${request.studentName ?? 'student'} ${request.studentNumber}`}
        >
          {kind.describe(request)}
        </RecordName>
      ),
    },
    { key: 'status', header: 'Status', render: ({ status }) => <RecordStatus status={status} /> },
  )
  return [
    requestColumn,
    {
      key: 'requested',
      header: 'Requested',
      className: 'hidden whitespace-nowrap @lg:table-cell',
      render: ({ requestedAt }) => formatDateTime(requestedAt),
    },
    statusColumn,
  ]
}

/** `kind` is one of requestKinds.js. */
export function RequestsPage({ kind }) {
  const { user } = useAuth()
  const columns = useMemo(() => getRequestColumns(kind), [kind])
  const filters = useMemo(
    () => [{ name: 'status', label: 'Status', emptyLabel: 'Any status', options: kind.statuses }],
    [kind],
  )

  return (
    <ResultsListPage
      title={kind.title}
      intro={kind.getIntro(getResultAccess(user))}
      fetchPage={kind.api.fetchPage}
      columns={columns}
      filters={filters}
      emptyText="There are no requests."
    />
  )
}
