import { useCallback, useRef, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import FormDialog from '../../components/form/FormDialog.jsx'
import DetailHeader from '../../components/records/DetailHeader.jsx'
import Button from '../../components/ui/Button.jsx'
import ConfirmDialog from '../../components/ui/ConfirmDialog.jsx'
import DataTable from '../../components/ui/DataTable.jsx'
import LoadState from '../../components/ui/LoadState.jsx'
import Panel from '../../components/ui/Panel.jsx'
import RecordStatus from '../../components/ui/RecordStatus.jsx'
import { useToast } from '../../components/ui/toastContext.js'
import { useAuth } from '../../features/auth/useAuth.js'
import {
  createQuestionVersion,
  deleteQuestionVersion,
  fetchQuestion,
  fetchTeachesCourse,
  saveQuestionVersion,
  updateQuestionStatus,
  updateVersionStatus,
} from '../../features/question-bank/questionBankService.js'
import {
  getQuestionFields,
  newQuestion,
  toQuestionForm,
} from '../../features/question-bank/questionFields.js'
import {
  getNextStatuses,
  getQuestionBankAccess,
  isEditable,
  QUESTION_BANK_PATH,
  statusActions,
} from '../../features/question-bank/questionRules.js'
import VersionPanel from '../../features/question-bank/VersionPanel.jsx'
import { useApiData } from '../../hooks/useApiData.js'
import { formatDateTime } from '../../lib/format.js'

/** Whether the API lets the user change a question that they can already read. */
async function fetchCanEdit(user, question) {
  const { canAuthor, seesUntaughtCourses } = getQuestionBankAccess(user)
  if (!canAuthor) return false
  if (!seesUntaughtCourses || question.createdBy === user.id) return true
  return fetchTeachesCourse(question.courseId, user.id)
}

const getVersionColumns = (shownId) => [
  {
    key: 'version',
    header: 'Version',
    className: 'w-full',
    render: ({ id, versionNumber }) =>
      id === shownId ? (
        <span className="font-medium">Version {versionNumber} (shown above)</span>
      ) : (
        <Link
          to={`?version=${versionNumber}`}
          className="font-medium text-teal hover:underline"
        >
          Version {versionNumber}
        </Link>
      ),
  },
  {
    key: 'created',
    header: 'Created',
    className: 'hidden whitespace-nowrap @md:table-cell',
    render: ({ createdAt }) => formatDateTime(createdAt),
  },
  { key: 'status', header: 'Status', render: ({ status }) => <RecordStatus status={status} /> },
]

export default function QuestionPage() {
  const { questionId } = useParams()
  // The key gives each question its own page state.
  return <Question key={questionId} questionId={questionId} />
}

function Question({ questionId }) {
  const { user } = useAuth()
  const navigate = useNavigate()
  const showToast = useToast()
  const [searchParams, setSearchParams] = useSearchParams()
  const [dialog, setDialog] = useState(null)

  const versionNumber = Number(searchParams.get('version'))
  const fetchThis = useCallback(async () => {
    const question = await fetchQuestion(questionId, versionNumber)
    return { question, canEdit: await fetchCanEdit(user, question) }
  }, [questionId, versionNumber, user])
  const { data, error, isLoading, reload } = useApiData(fetchThis)

  // A failed save may still have changed part of the version.
  const saveFailed = useRef(false)

  function closeDialog() {
    setDialog(null)
    if (saveFailed.current) reload()
    saveFailed.current = false
  }

  function finish(message, { showLatest = false } = {}) {
    closeDialog()
    showToast(message)
    if (showLatest) setSearchParams({}, { replace: true })
    reload()
  }

  if (!data || error) {
    return (
      <div className="border bg-surface">
        <LoadState label="Loading question" error={error} onRetry={reload} />
        {error && (
          <div className="px-5 pb-5">
            <Button variant="secondary" onClick={() => navigate(QUESTION_BANK_PATH)}>
              Back to questions
            </Button>
          </div>
        )}
      </div>
    )
  }

  const { question, canEdit } = data
  const { version, versions } = question
  const isArchived = question.status === 'archived'
  const isOnlyVersion = versions.length === 1
  const nextStatuses = version
    ? getNextStatuses(version.status, getQuestionBankAccess(user).roles, canEdit)
    : []
  const editable = Boolean(version) && canEdit && isEditable(version)
  const statusAction = statusActions[dialog]

  return (
    <div className="space-y-6" aria-busy={isLoading}>
      <DetailHeader
        backTo={QUESTION_BANK_PATH}
        backLabel="Questions"
        title={`${question.courseCode} question`}
        subtitle={question.courseTitle}
        status={question.status}
      >
        {canEdit && (
          <>
            <Button variant="secondary" onClick={() => setDialog('new-version')}>
              Create new version
            </Button>
            <Button variant="secondary" onClick={() => setDialog('question-status')}>
              {isArchived ? 'Restore question' : 'Archive question'}
            </Button>
          </>
        )}
      </DetailHeader>

      {version ? (
        <VersionPanel version={version} currentUserId={user.id}>
          {(editable || nextStatuses.length > 0) && (
            <>
              {editable && <Button onClick={() => setDialog('edit')}>Edit version</Button>}
              {nextStatuses.map((status) => (
                <Button
                  key={status}
                  variant={status === 'approved' ? 'primary' : 'secondary'}
                  onClick={() => setDialog(status)}
                >
                  {statusActions[status].label}
                </Button>
              ))}
              {editable && (
                <Button variant="secondary" onClick={() => setDialog('delete')}>
                  Delete version
                </Button>
              )}
            </>
          )}
        </VersionPanel>
      ) : (
        <p className="border bg-surface p-5 text-ink-muted">
          All versions of this question were deleted, so it has no content.
        </p>
      )}

      {versions.length > 1 && (
        <Panel title="All versions">
          <DataTable
            caption="All versions"
            columns={getVersionColumns(version.id)}
            rows={versions}
          />
        </Panel>
      )}

      {dialog === 'edit' && (
        <FormDialog
          title={`Edit version ${version.versionNumber}`}
          fields={getQuestionFields({ courseId: question.courseId })}
          initialValues={toQuestionForm(version)}
          submitLabel="Save changes"
          editing
          onSubmit={async (values) => {
            saveFailed.current = true
            await saveQuestionVersion(version.id, values)
            saveFailed.current = false
            finish('Version updated')
          }}
          onClose={closeDialog}
        />
      )}
      {dialog === 'new-version' && (
        <FormDialog
          title="Create new version"
          description={
            version
              ? `It starts as a copy of version ${version.versionNumber}, which is kept unchanged.`
              : undefined
          }
          fields={getQuestionFields({ courseId: question.courseId })}
          initialValues={version ? toQuestionForm(version) : newQuestion}
          submitLabel="Create new version"
          onSubmit={async (values) => {
            await createQuestionVersion(questionId, values)
            finish('New version created', { showLatest: true })
          }}
          onClose={closeDialog}
        />
      )}
      {dialog === 'delete' && (
        <ConfirmDialog
          title={`Delete version ${version.versionNumber}?`}
          confirmLabel="Delete version"
          onConfirm={async () => {
            await deleteQuestionVersion(version.id)
            finish('Version deleted', { showLatest: true })
          }}
          onClose={closeDialog}
        >
          <p>
            Its text, options and tags are permanently deleted.{' '}
            {isOnlyVersion &&
              'This is the only version, so the question stays in the bank with no content. To take a question out of use, archive it instead.'}
          </p>
        </ConfirmDialog>
      )}
      {dialog === 'question-status' && (
        <ConfirmDialog
          title={isArchived ? 'Restore this question?' : 'Archive this question?'}
          confirmLabel={isArchived ? 'Restore question' : 'Archive question'}
          variant={isArchived ? 'primary' : 'danger'}
          onConfirm={async () => {
            await updateQuestionStatus(questionId, isArchived ? 'active' : 'archived')
            finish(isArchived ? 'Question restored' : 'Question archived')
          }}
          onClose={closeDialog}
        >
          <p>
            {isArchived
              ? 'It is marked as active again. Its versions keep their own status.'
              : 'It is marked as out of use. Its versions are kept, and you can restore it later.'}
          </p>
        </ConfirmDialog>
      )}
      {statusAction && (
        <ConfirmDialog
          title={`${statusAction.label}: version ${version.versionNumber}?`}
          confirmLabel={statusAction.label}
          variant={statusAction.variant}
          onConfirm={async () => {
            await updateVersionStatus(version.id, dialog)
            finish(statusAction.done)
          }}
          onClose={closeDialog}
        >
          <p>{statusAction.body}</p>
        </ConfirmDialog>
      )}
    </div>
  )
}
