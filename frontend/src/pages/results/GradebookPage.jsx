import { useCallback, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import FormDialog from '../../components/form/FormDialog.jsx'
import DetailHeader from '../../components/records/DetailHeader.jsx'
import DetailList from '../../components/records/DetailList.jsx'
import RecordList from '../../components/records/RecordList.jsx'
import RecordName from '../../components/records/RecordName.jsx'
import Button from '../../components/ui/Button.jsx'
import { foldLastColumn } from '../../components/ui/foldLastColumn.jsx'
import LoadState from '../../components/ui/LoadState.jsx'
import Panel from '../../components/ui/Panel.jsx'
import RecordStatus from '../../components/ui/RecordStatus.jsx'
import { useToast } from '../../components/ui/toastContext.js'
import { useAuth } from '../../features/auth/useAuth.js'
import { noteFields } from '../../features/results/resultFields.js'
import {
  countResults,
  countStudents,
  createRowPager,
  formatTotal,
  getMarksPath,
  getResultAccess,
  getResultPath,
  isEditable,
  isOutOfDate,
  RESULT_STATUSES,
  RESULTS_PATH,
} from '../../features/results/resultRules.js'
import {
  calculateResults,
  fetchGradebook,
  publishExamResults,
  submitResults,
} from '../../features/results/resultService.js'
import { useApiData } from '../../hooks/useApiData.js'

const filters = [
  {
    name: 'status',
    label: 'Result',
    emptyLabel: 'Any status',
    options: [{ value: 'none', label: 'Not calculated' }, ...RESULT_STATUSES],
  },
]

const noResult = <p className="whitespace-nowrap text-ink-muted">Not calculated</p>

const totalText = ({ result }) => (result ? `${formatTotal(result)}, grade ${result.grade}` : null)

function getColumns(examId, questionCount, canGrade) {
  const markedText = ({ marks }) => `${marks.length} of ${questionCount} marked`
  const marksLink = (row) =>
    canGrade && isEditable(row.result) ? (
      <Link
        to={getMarksPath(examId, row.id)}
        aria-label={`Enter marks for ${row.studentName}`}
        className="text-teal hover:underline"
      >
        {markedText(row)}
      </Link>
    ) : (
      markedText(row)
    )
  const [studentColumn, statusColumn] = foldLastColumn(
    {
      key: 'student',
      header: 'Student',
      className: 'w-full',
      render: (row) => (
        <>
          <RecordName
            to={row.result ? getResultPath(row.result.id) : undefined}
            detail={[row.studentNumber, row.attendance === 'absent' && 'absent from the exam']
              .filter(Boolean)
              .join(', ')}
          >
            {row.studentName}
          </RecordName>
          <p className="mt-1 text-xs tabular-nums @lg:hidden">{marksLink(row)}</p>
          <p className="mt-1 text-xs tabular-nums @lg:hidden">{totalText(row)}</p>
          {isOutOfDate(row) && (
            <p className="mt-1 text-xs text-ink-muted">
              The question marks add up to {row.marksTotal}, not {row.result.totalMarks}.
            </p>
          )}
        </>
      ),
    },
    {
      key: 'status',
      header: 'Result',
      render: ({ result }) => (result ? <RecordStatus status={result.status} /> : noResult),
    },
  )
  return [
    studentColumn,
    {
      key: 'marks',
      header: 'Questions',
      className: 'hidden whitespace-nowrap tabular-nums @lg:table-cell',
      render: marksLink,
    },
    {
      key: 'total',
      header: 'Total',
      className: 'hidden whitespace-nowrap tabular-nums @lg:table-cell',
      render: (row) => totalText(row) ?? 'None',
    },
    statusColumn,
  ]
}

function StatisticsPanel({ statistics }) {
  const { summary, gradeDistribution, paperMaxMarks, passThresholdPercent } = statistics
  const grades = Object.entries(gradeDistribution).sort(([a], [b]) => a.localeCompare(b))

  return (
    <Panel
      title="Statistics"
      description={`Covers every calculated result, published or not. The pass mark is ${passThresholdPercent}%.`}
    >
      <DetailList
        items={[
          ['Results', summary.totalStudents],
          ['Average', `${summary.meanMarks} / ${paperMaxMarks}`],
          ['Median', `${summary.medianMarks} / ${paperMaxMarks}`],
          ['Lowest to highest', `${summary.minMarks} to ${summary.maxMarks}`],
          ['Passed', `${summary.passCount} (${summary.passRatePercent}%)`],
          ['Grades', grades.map(([grade, count]) => `${grade}: ${count}`).join(', ')],
        ]}
      />
    </Panel>
  )
}

const joinNotes = (...notes) => notes.filter(Boolean).join(' ')

/** The steps for the whole class that the API allows this user now. */
function getClassSteps({ exam, questions, rows, canGrade }, { canPublish }) {
  const steps = []
  const editable = rows.filter(({ result }) => isEditable(result))
  const drafts = editable.filter(({ result }) => result)
  const approved = rows.filter(({ result }) => result?.status === 'approved')
  const countIncomplete = (list) =>
    list.filter(({ marks }) => marks.length < questions.length).length

  if (canGrade && questions.length > 0 && editable.length > 0) {
    const incomplete = countIncomplete(editable)
    steps.push({
      label: 'Calculate results',
      description: joinNotes(
        `Adds up the question marks and sets the grade of ${countStudents(editable.length)}.`,
        incomplete > 0 &&
          `Questions without a mark count as 0, which affects ${countStudents(incomplete)}.`,
        drafts.some(isOutOfDate) &&
          'Any grace marks or correction already added to an unsubmitted result are lost.',
      ),
      // The API keeps the note only for results it creates.
      fields: drafts.length < editable.length ? noteFields : [],
      async submit({ reason }) {
        const results = await calculateResults(exam.id, { reason })
        return `${countResults(results.length)} calculated`
      },
    })
  }
  if (canGrade && drafts.length > 0) {
    const incomplete = countIncomplete(drafts)
    const outOfDate = drafts.filter(isOutOfDate).length
    steps.push({
      label: 'Submit results',
      description: joinNotes(
        `Sends ${countResults(drafts.length)} to moderation. After that, marks cannot be changed unless a moderator asks for a revision.`,
        incomplete > 0 && `Questions without a mark count as 0, which affects ${countResults(incomplete)}.`,
        outOfDate > 0 &&
          `The total of ${countResults(outOfDate)} differs from the question marks. Calculate first, unless that is due to grace marks or a correction.`,
      ),
      async submit({ reason }) {
        await submitResults(drafts.map(({ result }) => result.id), reason)
        return `${countResults(drafts.length)} submitted`
      },
    })
  }
  if (canPublish && approved.length > 0) {
    const waiting = rows.length - rows.filter(({ result }) => ['approved', 'published'].includes(result?.status)).length
    steps.push({
      label: 'Publish results',
      description: joinNotes(
        `Shows ${countResults(approved.length)} to the students at once. This cannot be taken back.`,
        waiting > 0 && `This leaves out ${countStudents(waiting)} without an approved result.`,
      ),
      async submit({ reason }) {
        const results = await publishExamResults(exam.id, reason)
        return `${countResults(results.length)} published`
      },
    })
  }
  return steps
}

export default function GradebookPage() {
  const { examId } = useParams()
  const { user } = useAuth()
  const navigate = useNavigate()
  const showToast = useToast()
  const [stepLabel, setStepLabel] = useState(null)

  const fetchThis = useCallback(() => fetchGradebook(examId, user), [examId, user])
  const { data, error, isLoading, reload } = useApiData(fetchThis)

  const rows = data?.rows
  const fetchPage = useMemo(() => createRowPager(rows ?? []), [rows])
  const questionCount = data?.questions?.length ?? 0
  const canGrade = Boolean(data?.canGrade)
  const columns = useMemo(
    () => getColumns(examId, questionCount, canGrade),
    [examId, questionCount, canGrade],
  )

  function closeDialog() {
    setStepLabel(null)
    // A refused or half-finished step may still have changed something.
    reload()
  }

  if (!data?.exam || error) {
    return (
      <div className="border bg-surface">
        {data && !error ? (
          <p className="p-5 text-ink-muted">
            This exam has no results yet. They appear here once its instructor calculates them.
          </p>
        ) : (
          <LoadState label="Loading marks and results" error={error} onRetry={reload} />
        )}
        {(data || error) && (
          <div className="px-5 pb-5">
            <Button variant="secondary" onClick={() => navigate(RESULTS_PATH)}>
              Back to results
            </Button>
          </div>
        )}
      </div>
    )
  }

  const { exam, statistics } = data
  const steps = getClassSteps(data, getResultAccess(user))
  const step = steps.find(({ label }) => label === stepLabel)

  return (
    <div className="space-y-6" aria-busy={isLoading}>
      <DetailHeader
        backTo={RESULTS_PATH}
        backLabel="Results"
        title={exam.title}
        subtitle={[
          `${exam.courseCode} ${exam.courseTitle}`,
          exam.sectionCode && `section ${exam.sectionCode}`,
        ]
          .filter(Boolean)
          .join(', ')}
        status={exam.status}
      >
        {steps.map(({ label }, index) => (
          <Button
            key={label}
            variant={index === 0 ? 'primary' : 'secondary'}
            onClick={() => setStepLabel(label)}
          >
            {label}
          </Button>
        ))}
      </DetailHeader>

      {['scheduled', 'in_progress'].includes(exam.status) && canGrade && (
        <p className="border bg-surface p-5 leading-6 text-ink-muted">
          This exam is not marked as completed yet. Marks can already be entered.
        </p>
      )}
      {questionCount === 0 && (
        <p className="border bg-surface p-5 leading-6 text-ink-muted">
          This exam’s paper has no questions, so there is nothing to mark.
        </p>
      )}
      {statistics && <StatisticsPanel statistics={statistics} />}
      <section aria-labelledby="students-heading" className="space-y-4">
        <h3 id="students-heading" className="text-lg font-semibold tracking-tight">
          Students
        </h3>
        <RecordList
          caption="Students"
          fetchPage={fetchPage}
          columns={columns}
          filters={filters}
          searchLabel="Search by name or number"
          emptyText="No students are enrolled in this exam’s course offering."
        />
      </section>

      {step && (
        <FormDialog
          title={step.label}
          description={step.description}
          fields={step.fields ?? noteFields}
          submitLabel={step.label}
          onSubmit={async (values) => {
            try {
              const message = await step.submit(values)
              closeDialog()
              showToast(message)
            } catch (failure) {
              // Trying again must leave out whatever was already done.
              reload()
              throw failure
            }
          }}
          onClose={closeDialog}
        />
      )}
    </div>
  )
}
