import { useCallback, useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import FormDialog from '../../components/form/FormDialog.jsx'
import DetailHeader from '../../components/records/DetailHeader.jsx'
import DetailList from '../../components/records/DetailList.jsx'
import VersionsPanel from '../../components/records/VersionsPanel.jsx'
import Alert from '../../components/ui/Alert.jsx'
import Button from '../../components/ui/Button.jsx'
import LoadState from '../../components/ui/LoadState.jsx'
import Panel from '../../components/ui/Panel.jsx'
import { useToast } from '../../components/ui/toastContext.js'
import { useAuth } from '../../features/auth/useAuth.js'
import {
  getSourceFields,
  noteFields,
  reviewFields,
  titleField,
} from '../../features/papers/paperFields.js'
import PaperQuestions from '../../features/papers/PaperQuestions.jsx'
import { PaperHistoryPanel, ReviewsPanel } from '../../features/papers/PaperRecords.jsx'
import {
  getNextStep,
  getPaperAccess,
  getPrintPath,
  isEditable,
  PAPERS_PATH,
} from '../../features/papers/paperRules.js'
import {
  createPaperVersion,
  fetchPaper,
  recordReview,
  renamePaper,
  takeStep,
} from '../../features/papers/paperService.js'
import { fetchTeachesCourse } from '../../features/question-bank/questionBankService.js'
import { useApiData } from '../../hooks/useApiData.js'
import { formatDateTime } from '../../lib/format.js'

/** The API lets instructors author for courses they teach, not papers they once made. */
async function fetchCanEdit(user, paper) {
  const { isAdministrator, canAuthor } = getPaperAccess(user)
  if (isAdministrator || !canAuthor) return isAdministrator
  return fetchTeachesCourse(paper.courseId, user.id)
}

export default function PaperPage() {
  const { paperId } = useParams()
  // The key gives each paper its own page state.
  return <Paper key={paperId} paperId={paperId} />
}

function Paper({ paperId }) {
  const { user } = useAuth()
  const navigate = useNavigate()
  const showToast = useToast()
  const [searchParams, setSearchParams] = useSearchParams()
  const [dialog, setDialog] = useState(null)
  const [notCopied, setNotCopied] = useState([])

  const versionNumber = Number(searchParams.get('version'))
  const fetchThis = useCallback(async () => {
    const paper = await fetchPaper(paperId, versionNumber)
    return { paper, canEdit: await fetchCanEdit(user, paper) }
  }, [paperId, versionNumber, user])
  const { data, error, isLoading, reload } = useApiData(fetchThis)

  const closeDialog = () => setDialog(null)

  function finish(message) {
    closeDialog()
    showToast(message)
    reload()
  }

  if (!data || error) {
    return (
      <div className="border bg-surface">
        <LoadState label="Loading paper" error={error} onRetry={reload} />
        {error && (
          <div className="px-5 pb-5">
            <Button variant="secondary" onClick={() => navigate(PAPERS_PATH)}>
              Back to papers
            </Button>
          </div>
        )}
      </div>
    )
  }

  const { paper, canEdit } = data
  const { version, versions } = paper
  const access = getPaperAccess(user)
  // The API refuses a decision by the version's own author.
  const isOwn = version?.createdBy === user.id
  const canModerate = access.canModerate && !isOwn
  const nextStep = version && getNextStep(version, { ...access, canModerate }, canEdit)
  const canReview = canModerate && version?.status === 'under_moderation'
  const needsOtherReviewer =
    access.canModerate && isOwn && ['submitted', 'under_moderation'].includes(version.status)

  async function handleCreateVersion({ source }) {
    const failed = await createPaperVersion(paperId, source === 'copy' ? version.questions : [])
    setNotCopied(failed)
    setSearchParams({}, { replace: true })
    finish('New version created')
  }

  return (
    <div className="space-y-6" aria-busy={isLoading}>
      <DetailHeader
        backTo={PAPERS_PATH}
        backLabel="Exam papers"
        title={paper.title}
        subtitle={`${paper.courseCode} ${paper.courseTitle}`}
        status={version?.status}
      >
        {nextStep && <Button onClick={() => setDialog('step')}>{nextStep.label}</Button>}
        {canReview && <Button onClick={() => setDialog('review')}>Record decision</Button>}
        {version?.questionCount > 0 && (
          <Button variant="secondary" onClick={() => navigate(getPrintPath(paperId, version.id))}>
            Print paper
          </Button>
        )}
        {canEdit && (
          <>
            <Button variant="secondary" onClick={() => setDialog('new-version')}>
              Create new version
            </Button>
            <Button variant="secondary" onClick={() => setDialog('rename')}>
              Rename paper
            </Button>
          </>
        )}
      </DetailHeader>

      {notCopied.length > 0 && (
        <Alert>
          These questions were not copied to the new version:
          {notCopied.map(({ id, prompt, reason }) => (
            <span key={id} className="mt-1 block wrap-anywhere">
              {prompt.slice(0, 100)} ({reason})
            </span>
          ))}
        </Alert>
      )}

      {needsOtherReviewer && (
        <p className="border bg-surface p-5 text-ink-muted">
          You created this version, so someone else has to moderate it.
        </p>
      )}

      {version ? (
        <>
          <Panel title={`Version ${version.versionNumber}`}>
            <DetailList
              items={[
                ['Questions', version.questionCount],
                ['Total marks', version.totalMarks],
                ['Created', formatDateTime(version.createdAt)],
                ['Last updated', formatDateTime(version.updatedAt)],
              ]}
            />
          </Panel>
          {version.reviews.length > 0 && <ReviewsPanel reviews={version.reviews} />}
          <PaperQuestions
            key={version.id}
            version={version}
            canEdit={canEdit && isEditable(version)}
            canSeeAnswers={access.canSeeAnswers}
            onChange={reload}
          />
          <PaperHistoryPanel history={version.history} />
          {versions.length > 1 && <VersionsPanel versions={versions} shownId={version.id} />}
        </>
      ) : (
        <p className="border bg-surface p-5 text-ink-muted">
          {access.seesFinishedOnly
            ? 'This paper has no approved or released version yet.'
            : 'This paper has no versions yet.'}
        </p>
      )}

      {dialog === 'rename' && (
        <FormDialog
          title="Rename paper"
          description="The title is shared by all versions of the paper."
          fields={[titleField]}
          initialValues={paper}
          submitLabel="Save title"
          editing
          onSubmit={async ({ title }) => {
            await renamePaper(paperId, title)
            finish('Paper renamed')
          }}
          onClose={closeDialog}
        />
      )}
      {dialog === 'new-version' && (
        <FormDialog
          title="Create new version"
          description="It is a new draft. Existing versions are kept unchanged, and versions cannot be deleted."
          fields={version ? getSourceFields(version) : []}
          initialValues={{ source: 'copy' }}
          submitLabel="Create new version"
          onSubmit={handleCreateVersion}
          onClose={closeDialog}
        />
      )}
      {dialog === 'step' && nextStep && (
        <FormDialog
          title={nextStep.label}
          description={nextStep.description}
          fields={noteFields}
          submitLabel={nextStep.label}
          onSubmit={async ({ reason }) => {
            await takeStep(version.id, nextStep.path, reason)
            finish(nextStep.done)
          }}
          onClose={closeDialog}
        />
      )}
      {dialog === 'review' && (
        <FormDialog
          title="Record decision"
          description="A decision is final for this submission. Rejected papers need a new version."
          fields={reviewFields}
          submitLabel="Record decision"
          onSubmit={async (values) => {
            await recordReview(version.id, values)
            finish('Decision recorded')
          }}
          onClose={closeDialog}
        />
      )}
    </div>
  )
}
