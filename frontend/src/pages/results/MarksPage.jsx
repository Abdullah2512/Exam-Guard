import { useCallback, useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate, useParams } from 'react-router-dom'
import { getControlClasses } from '../../components/form/controlClasses.js'
import DetailHeader from '../../components/records/DetailHeader.jsx'
import Alert from '../../components/ui/Alert.jsx'
import Button from '../../components/ui/Button.jsx'
import ConfirmDialog from '../../components/ui/ConfirmDialog.jsx'
import FieldMessage from '../../components/ui/FieldMessage.jsx'
import LoadState from '../../components/ui/LoadState.jsx'
import Panel from '../../components/ui/Panel.jsx'
import TextField from '../../components/ui/TextField.jsx'
import { useToast } from '../../components/ui/toastContext.js'
import { useAuth } from '../../features/auth/useAuth.js'
import {
  getGradebookPath,
  getMarksPath,
  getResultPath,
  isEditable,
  round2,
  validateAward,
} from '../../features/results/resultRules.js'
import { fetchGradebook, saveMarks } from '../../features/results/resultService.js'
import { useApiData } from '../../hooks/useApiData.js'

function getMarkError(text, question, stored) {
  if (text.trim() === '') {
    return stored === '' ? undefined : 'A mark cannot be removed once saved. Enter 0 instead.'
  }
  return validateAward(text, question.maxMarks)
}

const isSameMark = (text, stored) =>
  text.trim() === '' ? stored === '' : stored !== '' && Number(text) === Number(stored)

function MarksForm({ examId, student, questions, nextId, isRefreshing, onLeave, onHoldLink, onSaved }) {
  const navigate = useNavigate()
  const { state } = useLocation()
  const showToast = useToast()
  const [edits, setEdits] = useState({})
  const [reason, setReason] = useState('')
  const [failedAttempts, setFailedAttempts] = useState(0)
  const [formError, setFormError] = useState(null)
  const [saving, setSaving] = useState(null) // 'stay' or 'next'
  const inFlight = useRef(false)
  const formRef = useRef(null)

  const fields = questions.map((question) => {
    const mark = student.marks.find(({ paperQuestionId }) => paperQuestionId === question.id)
    const stored = mark ? String(mark.marksAwarded) : ''
    const text = edits[question.id] ?? stored
    return { question, stored, text, error: getMarkError(text, question, stored) }
  })
  const changed = fields.filter(({ text, stored }) => !isSameMark(text, stored))
  const isDirty = changed.length > 0
  const total = round2(fields.reduce((sum, { text, error }) => sum + (error ? 0 : Number(text)), 0))
  const maxTotal = round2(questions.reduce((sum, { maxMarks }) => sum + maxMarks, 0))
  const isBusy = Boolean(saving) || isRefreshing

  useEffect(() => {
    if (state?.focusFirst) formRef.current.querySelector('input')?.focus()
  }, [state])

  useEffect(() => {
    if (failedAttempts > 0) formRef.current.querySelector('[aria-invalid="true"]')?.focus()
  }, [failedAttempts])

  useEffect(() => {
    if (!isDirty) return undefined
    const warn = (event) => event.preventDefault()
    // Links anywhere in the app would drop the marks too, so they ask first.
    function holdLink(event) {
      const link = event.target.closest('a[href]')
      if (!link || event.ctrlKey || event.metaKey || event.shiftKey) return
      event.preventDefault()
      event.stopPropagation()
      onHoldLink(link.pathname + link.search)
    }
    window.addEventListener('beforeunload', warn)
    document.addEventListener('click', holdLink, true)
    return () => {
      window.removeEventListener('beforeunload', warn)
      document.removeEventListener('click', holdLink, true)
    }
  }, [isDirty, onHoldLink])

  async function save(then) {
    if (inFlight.current) return
    if (fields.some(({ error }) => error) || reason.trim().length > 500) {
      setFailedAttempts((count) => count + 1)
      setFormError(null)
      return
    }
    inFlight.current = true
    setSaving(then)
    setFormError(null)
    try {
      if (isDirty) {
        await saveMarks(
          examId,
          changed.map(({ question, text }) => ({
            enrollmentId: student.id,
            paperQuestionId: question.id,
            marksAwarded: Number(text),
          })),
          reason.trim(),
        )
        showToast(`Marks saved for ${student.studentName}`)
      }
      if (then === 'next') navigate(getMarksPath(examId, nextId), { state: { focusFirst: true } })
      else onSaved()
    } catch (error) {
      setFormError(error.message)
    } finally {
      inFlight.current = false
      setSaving(null)
    }
  }

  return (
    <form
      ref={formRef}
      noValidate
      onSubmit={(event) => {
        event.preventDefault()
        if (nextId) save('next')
        else if (isDirty) save('stay')
      }}
    >
      <Panel title="Question marks" description={`${total} of ${maxTotal} marks`}>
        <ol>
          {fields.map(({ question, text, stored, error }, index) => {
            const shownError = failedAttempts > 0 || edits[question.id] !== undefined ? error : undefined
            const id = `mark-${question.id}`
            return (
              <li key={question.id} className="p-5 not-first:border-t">
                <div className="flex items-start gap-3">
                  <span className="w-6 shrink-0 py-2.5 leading-6 font-semibold tabular-nums">
                    {index + 1}.
                  </span>
                  <label
                    htmlFor={id}
                    className="min-w-0 grow py-2.5 leading-6 wrap-anywhere whitespace-pre-line"
                  >
                    {question.prompt}
                  </label>
                  <span className="flex shrink-0 items-center gap-2">
                    <input
                      id={id}
                      type="text"
                      inputMode="decimal"
                      autoComplete="off"
                      disabled={isBusy}
                      value={text}
                      aria-invalid={Boolean(shownError)}
                      aria-describedby={shownError ? `${id}-message` : undefined}
                      onChange={(event) =>
                        setEdits((current) => ({ ...current, [question.id]: event.target.value }))
                      }
                      className={`max-w-20 pr-3 ${getControlClasses(shownError)}`}
                    />
                    <span className="min-w-11 whitespace-nowrap text-ink-muted tabular-nums">
                      / {question.maxMarks}
                    </span>
                  </span>
                </div>
                {shownError && (
                  <div className="pl-9">
                    <FieldMessage id={`${id}-message`} error={shownError} />
                  </div>
                )}
                {!shownError && stored === '' && text === '' && (
                  <p className="pl-9 text-xs text-ink-muted">Not marked. It counts as 0.</p>
                )}
              </li>
            )
          })}
        </ol>
        <div className="space-y-5 border-t p-5">
          {changed.some(({ stored }) => stored !== '') && (
            <TextField
              label="Reason for the change (optional)"
              hint="Kept in the history of each mark you changed."
              error={reason.trim().length > 500 ? 'Use 500 characters or fewer.' : undefined}
              value={reason}
              disabled={isBusy}
              onChange={(event) => setReason(event.target.value)}
            />
          )}
          {formError && <Alert>{formError}</Alert>}
          <div className="flex flex-wrap gap-3">
            {nextId && (
              <Button type="submit" disabled={isBusy} loading={saving === 'next'}>
                {isDirty ? 'Save and open next' : 'Open next student'}
              </Button>
            )}
            <Button
              variant={nextId ? 'secondary' : 'primary'}
              disabled={isBusy || !isDirty}
              loading={saving === 'stay'}
              onClick={() => save('stay')}
            >
              Save marks
            </Button>
            <Button variant="secondary" disabled={isBusy} onClick={() => onLeave(isDirty)}>
              Back to students
            </Button>
          </div>
        </div>
      </Panel>
    </form>
  )
}

export default function MarksPage() {
  const { examId, enrollmentId } = useParams()
  const { user } = useAuth()
  const navigate = useNavigate()
  const [leaving, setLeaving] = useState(null) // The path to open, once confirmed.

  const fetchThis = useCallback(() => fetchGradebook(examId, user), [examId, user])
  const { data, error, isLoading, reload } = useApiData(fetchThis)

  const goBack = () => navigate(getGradebookPath(examId))
  const student = data?.rows.find(({ id }) => id === enrollmentId)

  if (!student || error) {
    return (
      <div className="border bg-surface">
        {data && !error ? (
          <p className="p-5 text-ink-muted">This student does not take this exam.</p>
        ) : (
          <LoadState label="Loading marks" error={error} onRetry={reload} />
        )}
        {(data || error) && (
          <div className="px-5 pb-5">
            <Button variant="secondary" onClick={goBack}>
              Back to students
            </Button>
          </div>
        )}
      </div>
    )
  }

  const { exam, questions, rows, canGrade } = data
  const { result } = student
  const canEdit = canGrade && isEditable(result) && questions.length > 0
  // Students whose marks are locked are skipped.
  const queue = rows.filter((row) => row.id === enrollmentId || isEditable(row.result))
  const next = queue[queue.indexOf(student) + 1]

  return (
    <div className="space-y-6" aria-busy={isLoading}>
      <DetailHeader
        backTo={getGradebookPath(examId)}
        backLabel="All students of this exam"
        title={student.studentName}
        subtitle={`${student.studentNumber}, ${exam.title}`}
        status={result?.status}
      />
      {student.attendance === 'absent' && (
        <p className="border bg-surface p-5 leading-6 text-ink-muted">
          This student was recorded as absent. Without marks, the result is 0.
        </p>
      )}
      {canEdit ? (
        <MarksForm
          // Saved marks or another student start the form afresh.
          key={`${enrollmentId} ${student.marks.map(({ updatedAt }) => updatedAt).join()}`}
          examId={examId}
          student={student}
          questions={questions}
          nextId={next?.id}
          isRefreshing={isLoading}
          onLeave={(isDirty) => (isDirty ? setLeaving(getGradebookPath(examId)) : goBack())}
          onHoldLink={setLeaving}
          onSaved={reload}
        />
      ) : (
        <div className="border bg-surface p-5">
          <p className="leading-6 text-ink-muted">
            {!canGrade
              ? 'You cannot enter marks for this exam.'
              : questions.length === 0
                ? 'This exam’s paper has no questions, so there is nothing to mark.'
                : 'This result has been submitted, so its marks can no longer be changed here.'}
          </p>
          <Button
            variant="secondary"
            className="mt-4"
            onClick={() => (result ? navigate(getResultPath(result.id)) : goBack())}
          >
            {result ? 'View result' : 'Back to students'}
          </Button>
        </div>
      )}

      {leaving && (
        <ConfirmDialog
          title="Leave without saving?"
          confirmLabel="Leave without saving"
          onConfirm={() => navigate(leaving)}
          onClose={() => setLeaving(null)}
        >
          <p>The marks you changed for this student have not been saved.</p>
        </ConfirmDialog>
      )}
    </div>
  )
}
