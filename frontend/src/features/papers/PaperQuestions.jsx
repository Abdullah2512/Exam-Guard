import { ArrowDown, ArrowUp, Plus } from 'lucide-react'
import { useCallback, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import FormDialog from '../../components/form/FormDialog.jsx'
import Alert from '../../components/ui/Alert.jsx'
import Button from '../../components/ui/Button.jsx'
import ConfirmDialog from '../../components/ui/ConfirmDialog.jsx'
import IconButton from '../../components/ui/IconButton.jsx'
import LoadState from '../../components/ui/LoadState.jsx'
import Panel from '../../components/ui/Panel.jsx'
import { useToast } from '../../components/ui/toastContext.js'
import { useApiData } from '../../hooks/useApiData.js'
import { validateMarks } from '../question-bank/marks.js'
import QuestionAnswer from '../question-bank/QuestionAnswer.jsx'
import { fetchQuestionVersion } from '../question-bank/questionBankService.js'
import {
  DIFFICULTIES,
  getLabel,
  getQuestionPath,
  QUESTION_TYPES,
} from '../question-bank/questionRules.js'
import { createApprovedQuestionLookup } from './approvedQuestions.js'
import { validateSelectedQuestions } from './paperFields.js'
import {
  addPaperQuestions,
  addRandomQuestions,
  removePaperQuestion,
  swapPaperQuestions,
  updateMarks,
} from './paperService.js'
import RandomRulesField from './RandomRulesField.jsx'
import { createRule, toRuleBody, validateRules } from './randomRules.js'
import SelectedQuestionsField from './SelectedQuestionsField.jsx'

const marksFields = [
  {
    name: 'marks',
    label: 'Marks',
    required: true,
    requiredText: 'Enter the marks.',
    validate: validateMarks,
    inputProps: { inputMode: 'decimal' },
  },
]

/** Options and answer, which the paper's own data does not include. */
function Answer({ questionVersionId }) {
  const fetchThis = useCallback(() => fetchQuestionVersion(questionVersionId), [questionVersionId])
  const { data, error, reload } = useApiData(fetchThis)

  return (
    <div className="mt-4 border border-t-0">
      {!data || error ? (
        <div className="border-t">
          <LoadState label="Loading answer" error={error} onRetry={reload} />
        </div>
      ) : (
        <QuestionAnswer version={data} />
      )}
    </div>
  )
}

function Question({ question, number, showAnswer, canOpen, children }) {
  const { prompt, questionType, difficulty, versionNumber, questionId, maxMarks } = question
  const text = `Version ${versionNumber}`

  return (
    <li className="p-5 not-first:border-t">
      <div className="flex items-start gap-3">
        <span className="w-6 shrink-0 leading-6 font-semibold tabular-nums">{number}.</span>
        <div className="min-w-0 grow">
          <p className="leading-6 wrap-anywhere whitespace-pre-line">{prompt}</p>
          <p className="mt-1.5 text-xs text-ink-muted">
            {getLabel(QUESTION_TYPES, questionType)}, {getLabel(DIFFICULTIES, difficulty)},{' '}
            {canOpen ? (
              <Link
                to={`${getQuestionPath(questionId)}?version=${versionNumber}`}
                className="text-teal hover:underline"
              >
                {text}
              </Link>
            ) : (
              text
            )}
          </p>
        </div>
        <span className="shrink-0 leading-6 font-medium whitespace-nowrap tabular-nums">
          {maxMarks} {maxMarks === 1 ? 'mark' : 'marks'}
        </span>
      </div>
      <div className="sm:pl-9">
        {showAnswer && <Answer questionVersionId={question.questionVersionId} />}
        {children}
      </div>
    </li>
  )
}

/** A paper version's questions in order. `onChange` runs after each change. */
export default function PaperQuestions({ version, canEdit, canSeeAnswers, onChange }) {
  const { questions, totalMarks } = version
  const showToast = useToast()
  const [showAnswers, setShowAnswers] = useState(false)
  // { type: 'add' | 'random' | 'marks' | 'remove', question?, number? }
  const [dialog, setDialog] = useState(null)
  const [isMoving, setIsMoving] = useState(false)
  const [moveError, setMoveError] = useState(null)

  const addFields = useMemo(
    () => [
      {
        name: 'questions',
        label: 'Questions',
        control: SelectedQuestionsField,
        emptyValue: [],
        required: true,
        requiredText: 'Choose at least one question.',
        validate: validateSelectedQuestions,
        inputProps: {
          lookup: createApprovedQuestionLookup(
            version.courseId,
            questions.map(({ questionVersionId }) => questionVersionId),
          ),
          emptyText: 'No more approved questions match in this course.',
        },
        hint: 'Only approved questions of this course are listed. Marks start at each question’s own value.',
      },
    ],
    [version.courseId, questions],
  )

  const randomFields = useMemo(
    () => [
      {
        name: 'rules',
        label: 'Rules',
        control: RandomRulesField,
        emptyValue: [],
        required: true,
        validate: validateRules,
        inputProps: { topicParams: { courseId: version.courseId } },
      },
    ],
    [version.courseId],
  )

  const closeDialog = () => setDialog(null)

  function finish(message) {
    closeDialog()
    showToast(message)
    onChange()
  }

  async function swap(index, otherIndex) {
    setIsMoving(true)
    setMoveError(null)
    try {
      await swapPaperQuestions(version.id, questions[index], questions[otherIndex], questions)
    } catch (error) {
      setMoveError(error.message)
    }
    setIsMoving(false)
    onChange()
  }

  return (
    <Panel
      title="Questions"
      description={`${questions.length} ${questions.length === 1 ? 'question' : 'questions'}, ${totalMarks} marks in total`}
    >
      {moveError && (
        <div className="p-5 pb-0">
          <Alert>The question could not be moved. {moveError}</Alert>
        </div>
      )}
      {questions.length > 0 ? (
        <ol>
          {questions.map((question, index) => {
            const number = index + 1
            return (
              <Question
                key={question.id}
                question={question}
                number={number}
                showAnswer={showAnswers}
                canOpen={canSeeAnswers}
              >
                {canEdit && (
                  <div className="mt-2 -ml-2.5 flex flex-wrap items-center gap-x-4">
                    <span className="flex">
                      <IconButton
                        icon={ArrowUp}
                        label={`Move question ${number} up`}
                        disabled={isMoving || index === 0}
                        onClick={() => swap(index, index - 1)}
                        className="text-ink-muted enabled:hover:text-ink disabled:opacity-40"
                      />
                      <IconButton
                        icon={ArrowDown}
                        label={`Move question ${number} down`}
                        disabled={isMoving || number === questions.length}
                        onClick={() => swap(index, index + 1)}
                        className="text-ink-muted enabled:hover:text-ink disabled:opacity-40"
                      />
                    </span>
                    <button
                      type="button"
                      aria-label={`Change marks of question ${number}`}
                      onClick={() => setDialog({ type: 'marks', question, number })}
                      className="min-h-10 font-medium text-teal hover:underline"
                    >
                      Change marks
                    </button>
                    <button
                      type="button"
                      aria-label={`Remove question ${number}`}
                      onClick={() => setDialog({ type: 'remove', question, number })}
                      className="min-h-10 font-medium text-danger hover:underline"
                    >
                      Remove
                    </button>
                  </div>
                )}
              </Question>
            )
          })}
        </ol>
      ) : (
        <p className="p-5 text-ink-muted">
          {canEdit
            ? 'This version has no questions yet. Add at least one before submitting it.'
            : 'This version has no questions.'}
        </p>
      )}
      {(canEdit || (canSeeAnswers && questions.length > 0)) && (
        <div className="flex flex-wrap gap-3 border-t p-5">
          {canEdit && (
            <Button
              variant={questions.length > 0 ? 'secondary' : 'primary'}
              onClick={() => setDialog({ type: 'add' })}
            >
              <Plus className="size-4" aria-hidden="true" />
              Add questions
            </Button>
          )}
          {canEdit && (
            <Button variant="secondary" onClick={() => setDialog({ type: 'random' })}>
              Add random questions
            </Button>
          )}
          {canSeeAnswers && questions.length > 0 && (
            <Button
              variant="secondary"
              aria-pressed={showAnswers}
              onClick={() => setShowAnswers((current) => !current)}
            >
              {showAnswers ? 'Hide options and answers' : 'Show options and answers'}
            </Button>
          )}
        </div>
      )}

      {dialog?.type === 'add' && (
        <FormDialog
          title="Add questions"
          fields={addFields}
          submitLabel="Add to paper"
          onSubmit={async (values) => {
            await addPaperQuestions(version.id, values.questions)
            finish(values.questions.length === 1 ? 'Question added' : 'Questions added')
          }}
          onClose={() => {
            closeDialog()
            // A failed attempt may still have added some of them.
            onChange()
          }}
        />
      )}
      {dialog?.type === 'random' && (
        <FormDialog
          title="Add random questions"
          description="Each rule picks approved questions of this course that are not in the paper yet. Nothing is added unless every rule can be met."
          fields={randomFields}
          initialValues={{ rules: [createRule()] }}
          submitLabel="Add to paper"
          onSubmit={async ({ rules }) => {
            await addRandomQuestions(version.id, rules.map(toRuleBody))
            finish('Random questions added')
          }}
          onClose={closeDialog}
        />
      )}
      {dialog?.type === 'marks' && (
        <FormDialog
          title={`Change marks of question ${dialog.number}`}
          description="Only this paper version is changed, not the question itself."
          fields={marksFields}
          initialValues={{ marks: String(dialog.question.maxMarks) }}
          submitLabel="Save marks"
          editing
          onSubmit={async ({ marks }) => {
            await updateMarks(version.id, dialog.question.id, marks)
            finish('Marks updated')
          }}
          onClose={closeDialog}
        />
      )}
      {dialog?.type === 'remove' && (
        <ConfirmDialog
          title={`Remove question ${dialog.number}?`}
          confirmLabel="Remove question"
          onConfirm={async () => {
            await removePaperQuestion(version.id, dialog.question.id)
            finish('Question removed')
          }}
          onClose={closeDialog}
        >
          <p>It is taken out of this paper version only, and stays in the question bank.</p>
        </ConfirmDialog>
      )}
    </Panel>
  )
}
