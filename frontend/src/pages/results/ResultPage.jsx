import { useCallback, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import FormDialog from '../../components/form/FormDialog.jsx'
import DetailHeader from '../../components/records/DetailHeader.jsx'
import DetailList from '../../components/records/DetailList.jsx'
import Button from '../../components/ui/Button.jsx'
import LoadState from '../../components/ui/LoadState.jsx'
import Panel from '../../components/ui/Panel.jsx'
import { useToast } from '../../components/ui/toastContext.js'
import { useAuth } from '../../features/auth/useAuth.js'
import { graceRequests, recheckingRequests } from '../../features/results/requestKinds.js'
import {
  getGraceFields,
  getModerationFields,
  noteFields,
  recheckingFields,
  toModerationBody,
} from '../../features/results/resultFields.js'
import {
  GradingScalePanel,
  ModerationsPanel,
  QuestionMarksPanel,
  RequestsPanel,
  StatusHistoryPanel,
} from '../../features/results/ResultRecords.jsx'
import {
  formatTotal,
  getGradebookPath,
  getMarksPath,
  getPercentage,
  getResultAccess,
  isEditable,
  isOutOfDate,
  MY_RESULTS_PATH,
  RESULTS_PATH,
  sumMarks,
} from '../../features/results/resultRules.js'
import {
  calculateResults,
  fetchResult,
  graceApi,
  recheckingApi,
  recordModeration,
  takeResultStep,
} from '../../features/results/resultService.js'
import { useApiData } from '../../hooks/useApiData.js'
import { formatDateTime } from '../../lib/format.js'

const isOpenRequest = ({ status }) => ['requested', 'under_review', 'approved'].includes(status)

const createStep = (path, label, done, description) => ({
  label,
  done,
  description,
  fields: noteFields,
  submit: (id, { reason }) => takeResultStep(id, path, reason),
})

const submitStep = createStep(
  'submit',
  'Submit for moderation',
  'Result submitted',
  'Its marks cannot be changed unless a moderator asks for a revision. Questions without a mark count as 0.',
)
const startStep = createStep(
  'start-moderation',
  'Start moderation',
  'Moderation started',
  'This shows that the review has begun. You can then record a decision.',
)
const publishStep = createStep(
  'publish',
  'Publish result',
  'Result published',
  'The student can see it at once. It cannot be taken back, and after this its marks change only through rechecking.',
)

const recalculateStep = {
  label: 'Recalculate',
  done: 'Result calculated',
  description:
    'The total becomes the sum of the question marks, plus any grace marks already applied.',
  fields: [],
  submit: (id, values, { examSessionId, enrollmentId }) =>
    calculateResults(examSessionId, { enrollmentId }),
}

/** Whether the user marked or submitted the result, so that someone else has to review it. */
const isMarker = ({ staff }, user) =>
  staff.questions.some(({ mark }) => mark?.enteredBy === user.id) ||
  staff.history.some(({ newStatus, changedBy }) => newStatus === 'submitted' && changedBy === user.id)

/** Why a moderator cannot review this result themselves, if so. */
function getReviewNotice(result, access, user) {
  const isInReview = result.status === 'submitted' || result.status === 'under_moderation'
  if (!result.staff || !access.canModerate || !isInReview) return null
  if (result.isOwn) return 'This is your own result, so another moderator has to review it.'
  return isMarker(result, user)
    ? 'You marked or submitted this result, so another moderator has to review it.'
    : null
}

/** What the API lets this user do with the result now, the main step first. */
function getSteps(result, access, canReview) {
  const { status, staff, isOwn, rechecking } = result
  const steps = []
  if (staff) {
    const total = sumMarks(staff.questions.flatMap(({ mark }) => mark ?? []))
    if (staff.canGrade && isEditable(result)) {
      steps.push(submitStep)
      if (isOutOfDate({ result, marksTotal: total })) steps.push(recalculateStep)
    }
    if (canReview && status === 'submitted') steps.push(startStep)
    if (canReview && status === 'under_moderation') {
      steps.push({
        label: 'Record decision',
        done: 'Decision recorded',
        description: `The total is ${formatTotal(result)}, grade ${result.grade ?? 'not set'}.`,
        fields: getModerationFields(result),
        initialValues: { adjustmentType: 'none' },
        submit: (id, values) => recordModeration(id, toModerationBody(values)),
      })
    }
    if (access.canPublish && status === 'approved') steps.push(publishStep)
    if (
      staff.canGrade &&
      status !== 'published' &&
      result.totalMarks < result.paperMaxMarks &&
      !staff.grace.some(isOpenRequest)
    ) {
      steps.push({
        label: 'Request grace marks',
        done: 'Grace marks requested',
        description: 'A moderator decides whether to add them.',
        fields: getGraceFields(result),
        submit: (id, { requestedAdjustment, reason }) =>
          graceApi.create({
            resultId: id,
            requestedAdjustment: Number(requestedAdjustment),
            reason,
          }),
      })
    }
  }
  if (isOwn && access.isStudent && status === 'published' && !rechecking.some(isOpenRequest)) {
    steps.push({
      label: 'Request rechecking',
      done: 'Rechecking requested',
      description: 'A moderator checks your marks again. Your total can go up or down.',
      fields: recheckingFields,
      submit: (id, { reason }) => recheckingApi.create({ resultId: id, reason }),
    })
  }
  return steps
}

export default function ResultPage() {
  const { resultId } = useParams()
  const { user } = useAuth()
  const navigate = useNavigate()
  const showToast = useToast()
  const [step, setStep] = useState(null)

  const fetchThis = useCallback(() => fetchResult(resultId, user), [resultId, user])
  const { data: result, error, isLoading, reload } = useApiData(fetchThis)

  function closeDialog() {
    setStep(null)
    // Someone else may have moved it on, which is one reason for a refusal.
    reload()
  }

  if (!result || error) {
    return (
      <div className="border bg-surface">
        <LoadState label="Loading result" error={error} onRetry={reload} />
        {error && (
          <div className="px-5 pb-5">
            <Button variant="secondary" onClick={() => navigate(RESULTS_PATH)}>
              Back to results
            </Button>
          </div>
        )}
      </div>
    )
  }

  const { staff, policy, rechecking, examSessionId } = result
  const percentage = getPercentage(result)
  const access = getResultAccess(user)
  const reviewNotice = getReviewNotice(result, access, user)
  const steps = getSteps(result, access, access.canModerate && !reviewNotice)

  return (
    <div className="space-y-6" aria-busy={isLoading}>
      <DetailHeader
        backTo={staff ? getGradebookPath(examSessionId) : MY_RESULTS_PATH}
        backLabel={staff ? 'All students of this exam' : 'My results'}
        title={staff ? result.studentName : result.sessionTitle}
        subtitle={
          staff
            ? `${result.studentNumber}, ${result.sessionTitle}`
            : `${result.courseCode} ${result.courseTitle}`
        }
        status={result.status}
      >
        {steps.map((option, index) => (
          <Button
            key={option.label}
            variant={index === 0 ? 'primary' : 'secondary'}
            onClick={() => setStep(option)}
          >
            {option.label}
          </Button>
        ))}
        {staff?.canGrade && isEditable(result) && (
          <Button
            variant="secondary"
            onClick={() => navigate(getMarksPath(examSessionId, result.enrollmentId))}
          >
            Edit marks
          </Button>
        )}
      </DetailHeader>

      {reviewNotice && (
        <p className="border bg-surface p-5 leading-6 text-ink-muted">{reviewNotice}</p>
      )}
      <Panel title="Result">
        <DetailList
          items={[
            ['Total marks', formatTotal(result)],
            ['Percentage', `${percentage}%`],
            ['Grade', result.grade ?? 'Not set'],
            ['Outcome', percentage >= policy.passThresholdPercent ? 'Pass' : 'Fail'],
            ['Course', `${result.courseCode} ${result.courseTitle}`],
            ['Published', result.publishedAt ? formatDateTime(result.publishedAt) : 'Not yet'],
          ]}
        />
      </Panel>
      {staff && <QuestionMarksPanel result={result} questions={staff.questions} />}
      {staff?.moderations.length > 0 && <ModerationsPanel moderations={staff.moderations} />}
      {staff?.grace?.length > 0 && <RequestsPanel kind={graceRequests} requests={staff.grace} />}
      {rechecking.length > 0 && <RequestsPanel kind={recheckingRequests} requests={rechecking} />}
      {staff && <StatusHistoryPanel history={staff.history} />}
      <GradingScalePanel policy={policy} />

      {step && (
        <FormDialog
          title={step.label}
          description={step.description}
          fields={step.fields}
          initialValues={step.initialValues}
          submitLabel={step.label}
          onSubmit={async (values) => {
            await step.submit(resultId, values, result)
            closeDialog()
            showToast(step.done)
          }}
          onClose={closeDialog}
        />
      )}
    </div>
  )
}
