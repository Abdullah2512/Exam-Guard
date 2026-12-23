import { useCallback, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import FormDialog from '../../components/form/FormDialog.jsx'
import DetailHeader from '../../components/records/DetailHeader.jsx'
import DetailList from '../../components/records/DetailList.jsx'
import Button from '../../components/ui/Button.jsx'
import LoadState from '../../components/ui/LoadState.jsx'
import Panel from '../../components/ui/Panel.jsx'
import { useToast } from '../../components/ui/toastContext.js'
import { useAuth } from '../../features/auth/useAuth.js'
import { StatusHistoryPanel } from '../../features/results/ResultRecords.jsx'
import { formatTotal, getResultAccess, getResultPath } from '../../features/results/resultRules.js'
import { fetchQuestionsToRecheck } from '../../features/results/resultService.js'
import { useApiData } from '../../hooks/useApiData.js'
import { formatDateTime } from '../../lib/format.js'

/** A grace mark or rechecking request; `kind` is one of requestKinds.js. */
export default function RequestPage({ kind }) {
  const { requestId } = useParams()
  const { user } = useAuth()
  const navigate = useNavigate()
  const showToast = useToast()
  const [step, setStep] = useState(null)

  const fetchThis = useCallback(async () => {
    const request = await kind.api.fetchOne(requestId)
    return kind.needsQuestions?.(request, getResultAccess(user))
      ? { ...request, questions: await fetchQuestionsToRecheck(request.result) }
      : request
  }, [kind, requestId, user])
  const { data: request, error, isLoading, reload } = useApiData(fetchThis)

  function closeDialog() {
    setStep(null)
    // Someone else may have dealt with it, which is one reason for a refusal.
    reload()
  }

  if (!request || error) {
    return (
      <div className="border bg-surface">
        <LoadState label="Loading request" error={error} onRetry={reload} />
        {error && (
          <div className="px-5 pb-5">
            <Button variant="secondary" onClick={() => navigate(kind.path)}>
              Back to requests
            </Button>
          </div>
        )}
      </div>
    )
  }

  const { result } = request
  const access = getResultAccess(user)
  const steps = kind.getSteps(request, access, user)
  const notice = kind.getNotice(request, access, user)

  return (
    <div className="space-y-6" aria-busy={isLoading}>
      <DetailHeader
        backTo={kind.path}
        backLabel={kind.title}
        title={kind.name}
        subtitle={`${result.studentName}, ${result.studentNumber}`}
        status={request.status}
      >
        {steps.map((option) => (
          <Button key={option.label} variant={option.variant} onClick={() => setStep(option)}>
            {option.label}
          </Button>
        ))}
      </DetailHeader>

      {notice && <p className="border bg-surface p-5 leading-6 text-ink-muted">{notice}</p>}
      <Panel title="Request">
        <DetailList
          items={[
            ...kind.getDetails(request),
            ['Requested', formatDateTime(request.requestedAt)],
            ['Reason', request.reason],
            ...(request.decidedAt
              ? [['Decided', `${formatDateTime(request.decidedAt)} by ${request.decidedByName}`]]
              : []),
            ...(request.resolution ? [['Explanation', request.resolution]] : []),
          ]}
        />
      </Panel>
      <Panel title="Result">
        <DetailList
          items={[
            ['Exam', `${result.sessionTitle}, ${result.courseCode}`],
            ['Total now', formatTotal(result)],
            ['Grade now', result.grade ?? 'Not set'],
          ]}
        />
        <div className="border-t p-5">
          <Link to={getResultPath(result.id)} className="font-medium text-teal hover:underline">
            View result
          </Link>
        </div>
      </Panel>
      <StatusHistoryPanel history={request.history} />

      {step && (
        <FormDialog
          title={step.label}
          description={step.description}
          fields={step.fields}
          submitLabel={step.label}
          onSubmit={async (values) => {
            await kind.api.act(requestId, step.action, step.toBody?.(values) ?? values)
            closeDialog()
            showToast(step.done)
          }}
          onClose={closeDialog}
        />
      )}
    </div>
  )
}
