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
import { termLookup } from '../../features/academic/lookups.js'
import { useAuth } from '../../features/auth/useAuth.js'
import { createFields, timeZoneNote, toExamBody } from '../../features/exams/examFields.js'
import { EXAM_STATUSES, getExamAccess, getExamPath } from '../../features/exams/examRules.js'
import { createExam, fetchExams } from '../../features/exams/examService.js'
import { formatTimeRange } from '../../features/exams/examTime.js'
import { formatDay } from '../../lib/format.js'

const examColumn = {
  key: 'exam',
  header: 'Exam',
  className: 'w-full',
  render: (exam) => (
    <>
      <RecordName
        to={getExamPath(exam.id)}
        detail={`${exam.courseCode} ${exam.courseTitle}, section ${exam.sectionCode}`}
      >
        {exam.title}
      </RecordName>
      <time dateTime={exam.startsAt} className="mt-1 block text-xs @lg:hidden">
        {formatDay(exam.startsAt)}, {formatTimeRange(exam.startsAt, exam.endsAt)}
      </time>
    </>
  ),
}

const columns = [
  {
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
  },
  ...foldLastColumn(examColumn, {
    key: 'status',
    header: 'Status',
    render: ({ status }) => <RecordStatus status={status} />,
  }),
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

const scopeText = {
  all: { emptyText: 'No exams are scheduled from today onwards.' },
  invigilated: {
    intro: 'Exams you are assigned to invigilate.',
    emptyText: 'You have no exams to invigilate from today onwards.',
  },
  taught: {
    intro: 'Exams for the courses you teach.',
    emptyText: 'Your courses have no exams from today onwards.',
  },
  enrolled: {
    intro: 'Exams for the courses you are enrolled in.',
    emptyText: 'You have no exams from today onwards.',
  },
}

export default function ExamsPage() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const showToast = useToast()
  const [creating, setCreating] = useState(false)

  const { canManage, scope } = getExamAccess(user)
  const { intro, emptyText } = scopeText[scope]
  const baseParams = useMemo(() => ({ from: getMidnight() }), [])

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight">Exams</h2>
          {intro && <p className="mt-1 leading-6 text-ink-muted">{intro}</p>}
        </div>
        {canManage && (
          <Button onClick={() => setCreating(true)}>
            <Plus className="size-4" aria-hidden="true" />
            Schedule exam
          </Button>
        )}
      </div>
      <RecordList
        caption="Exams"
        fetchPage={fetchExams}
        baseParams={baseParams}
        columns={columns}
        filters={canManage ? [datesFilter, statusFilter, termFilter] : [datesFilter, statusFilter]}
        searchLabel="Search by title or course"
        emptyText={emptyText}
      />
      {creating && (
        <FormDialog
          title="Schedule exam"
          description={timeZoneNote}
          fields={createFields}
          submitLabel="Schedule exam"
          onSubmit={async (values) => {
            const exam = await createExam(toExamBody(values))
            showToast('Exam scheduled')
            navigate(getExamPath(exam.id))
          }}
          onClose={() => setCreating(false)}
        />
      )}
    </div>
  )
}
