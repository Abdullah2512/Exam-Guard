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
import {
  getCourseField,
  getFilterCourseLookup,
  outcomeLookup,
  topicLookup,
} from '../../features/question-bank/lookups.js'
import { createQuestion, fetchQuestions } from '../../features/question-bank/questionBankService.js'
import { getQuestionFields, newQuestion } from '../../features/question-bank/questionFields.js'
import {
  DIFFICULTIES,
  getLabel,
  getQuestionBankAccess,
  getQuestionPath,
  QUESTION_STATUSES,
  QUESTION_TYPES,
  VERSION_STATUSES,
} from '../../features/question-bank/questionRules.js'
import QuestionBankTabs from './QuestionBankTabs.jsx'

// Each row costs a request of its own; see fetchQuestions.
const PAGE = { limit: 10 }

const versionColumn = (key, header, render, className = '') => ({
  key,
  header,
  className: `hidden whitespace-nowrap @2xl:table-cell ${className}`,
  render: ({ latest }) => (latest ? render(latest) : null),
})

const [questionColumn, statusColumn] = foldLastColumn(
  {
    key: 'question',
    header: 'Question',
    className: 'w-full',
    render: (question) => (
      <RecordName
        to={getQuestionPath(question.id)}
        detail={`${question.courseCode} ${question.courseTitle}`}
      >
        <span className="line-clamp-2">{question.latest?.prompt ?? 'Question without a version'}</span>
      </RecordName>
    ),
  },
  {
    key: 'status',
    header: 'Status',
    render: ({ status, latest }) => {
      // An archived question is out of use, whatever its latest version says.
      const shown = status === 'archived' ? status : latest?.status
      return shown ? <RecordStatus status={shown} /> : null
    },
  },
)

const columns = [
  questionColumn,
  versionColumn('type', 'Type', (version) => getLabel(QUESTION_TYPES, version.questionType)),
  versionColumn('difficulty', 'Difficulty', (version) => getLabel(DIFFICULTIES, version.difficulty)),
  versionColumn('marks', 'Marks', (version) => version.defaultMarks, 'tabular-nums'),
  statusColumn,
]

const getLookupParams = (read) => (read('courseId') ? { courseId: read('courseId') } : {})

const getFilters = (seesEveryQuestion) => [
  {
    name: 'courseId',
    label: 'Course',
    emptyLabel: 'All courses',
    lookup: getFilterCourseLookup(seesEveryQuestion),
    resets: ['topicId', 'outcomeId'],
  },
  { name: 'topicId', label: 'Topic', emptyLabel: 'All topics', lookup: topicLookup, getLookupParams },
  {
    name: 'outcomeId',
    label: 'Learning outcome',
    emptyLabel: 'All outcomes',
    lookup: outcomeLookup,
    getLookupParams,
  },
  { name: 'questionType', label: 'Type', emptyLabel: 'All types', options: QUESTION_TYPES },
  { name: 'difficulty', label: 'Difficulty', emptyLabel: 'All difficulties', options: DIFFICULTIES },
  {
    name: 'versionStatus',
    label: 'Review status',
    emptyLabel: 'All review statuses',
    options: VERSION_STATUSES,
  },
  {
    name: 'status',
    label: 'Question status',
    emptyLabel: 'Active and archived',
    options: QUESTION_STATUSES,
  },
]

export default function QuestionsPage() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const showToast = useToast()
  const [creating, setCreating] = useState(false)

  const { canAuthor, seesEveryQuestion } = getQuestionBankAccess(user)
  const filters = useMemo(() => getFilters(seesEveryQuestion), [seesEveryQuestion])
  const fields = useMemo(() => getQuestionFields({ courseField: getCourseField(user) }), [user])

  return (
    <div className="space-y-6">
      <QuestionBankTabs />
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight">Questions</h2>
          <p className="mt-1 leading-6 text-ink-muted">
            The list shows each question&rsquo;s latest version. Search and filters also match
            earlier ones.
          </p>
        </div>
        {canAuthor && (
          <Button onClick={() => setCreating(true)}>
            <Plus className="size-4" aria-hidden="true" />
            Create question
          </Button>
        )}
      </div>
      <RecordList
        caption="Questions"
        fetchPage={fetchQuestions}
        baseParams={PAGE}
        columns={columns}
        filters={filters}
        searchLabel="Search question text"
        emptyText={
          seesEveryQuestion
            ? 'There are no questions yet.'
            : 'There are no questions yet for the courses you teach.'
        }
      />
      {creating && (
        <FormDialog
          title="Create question"
          description="It is saved as a draft that you can edit before submitting it for review."
          fields={fields}
          initialValues={newQuestion}
          submitLabel="Create question"
          onSubmit={async (values) => {
            const question = await createQuestion(values)
            showToast('Question created')
            navigate(getQuestionPath(question.id))
          }}
          onClose={() => setCreating(false)}
        />
      )}
    </div>
  )
}
