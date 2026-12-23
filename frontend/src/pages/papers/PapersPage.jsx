import { Plus } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import FormDialog from '../../components/form/FormDialog.jsx'
import RecordList from '../../components/records/RecordList.jsx'
import RecordName from '../../components/records/RecordName.jsx'
import Button from '../../components/ui/Button.jsx'
import { foldLastColumn } from '../../components/ui/foldLastColumn.jsx'
import RecordStatus from '../../components/ui/RecordStatus.jsx'
import { useToast } from '../../components/ui/toastContext.js'
import { useAuth } from '../../features/auth/useAuth.js'
import { titleField } from '../../features/papers/paperFields.js'
import { getPaperAccess, getPaperPath, PAPER_STATUSES } from '../../features/papers/paperRules.js'
import { createPaper, fetchPapers } from '../../features/papers/paperService.js'
import { getCourseField, getFilterCourseLookup } from '../../features/question-bank/lookups.js'
import { formatDateTime } from '../../lib/format.js'

const [paperColumn, statusColumn] = foldLastColumn(
  {
    key: 'paper',
    header: 'Paper',
    className: 'w-full',
    render: (paper) => (
      <RecordName to={getPaperPath(paper.id)} detail={`${paper.courseCode} ${paper.courseTitle}`}>
        {paper.title}
      </RecordName>
    ),
  },
  {
    key: 'status',
    header: 'Latest version',
    render: ({ latestVersionStatus }) =>
      latestVersionStatus ? <RecordStatus status={latestVersionStatus} /> : 'None',
  },
)

const columns = [
  paperColumn,
  {
    key: 'versions',
    header: 'Versions',
    className: 'hidden tabular-nums @xl:table-cell',
    render: ({ versionCount }) => versionCount,
  },
  {
    key: 'created',
    header: 'Created',
    className: 'hidden whitespace-nowrap @2xl:table-cell',
    render: ({ createdAt }) => formatDateTime(createdAt),
  },
  statusColumn,
]

const FINISHED = ['approved', 'released']

const getFilters = ({ seesEveryPaper, seesFinishedOnly }) => [
  {
    name: 'courseId',
    label: 'Course',
    emptyLabel: 'All courses',
    lookup: getFilterCourseLookup(seesEveryPaper),
  },
  {
    name: 'status',
    label: 'Has a version that is',
    emptyLabel: 'Any status',
    options: seesFinishedOnly
      ? PAPER_STATUSES.filter(({ value }) => FINISHED.includes(value))
      : PAPER_STATUSES,
  },
]

function getEmptyText({ seesEveryPaper, seesFinishedOnly }) {
  if (seesFinishedOnly) return 'No papers have been approved yet.'
  return seesEveryPaper
    ? 'There are no papers yet.'
    : 'There are no papers yet for the courses you teach.'
}

export default function PapersPage() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const showToast = useToast()
  const [creating, setCreating] = useState(false)

  const access = useMemo(() => getPaperAccess(user), [user])
  const filters = useMemo(() => getFilters(access), [access])

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight">Exam papers</h2>
          {access.seesFinishedOnly && (
            <p className="mt-1 leading-6 text-ink-muted">
              Papers with an approved or released version.
            </p>
          )}
        </div>
        {access.canAuthor && (
          <Button onClick={() => setCreating(true)}>
            <Plus className="size-4" aria-hidden="true" />
            Create paper
          </Button>
        )}
      </div>
      <RecordList
        caption="Exam papers"
        fetchPage={fetchPapers}
        columns={columns}
        filters={filters}
        searchLabel="Search by title or course code"
        emptyText={getEmptyText(access)}
      />
      {creating && (
        <FormDialog
          title="Create paper"
          description="It starts with an empty draft, to which you then add questions."
          fields={[getCourseField(user), titleField]}
          submitLabel="Create paper"
          onSubmit={async (values) => {
            const paper = await createPaper(values)
            showToast('Paper created')
            navigate(getPaperPath(paper.id))
          }}
          onClose={() => setCreating(false)}
        />
      )}
    </div>
  )
}
