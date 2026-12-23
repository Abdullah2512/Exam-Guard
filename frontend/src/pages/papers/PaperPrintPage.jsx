import { useCallback } from 'react'
import { useParams, useSearchParams } from 'react-router-dom'
import SelectField from '../../components/form/SelectField.jsx'
import LoadState from '../../components/ui/LoadState.jsx'
import { getPaperPath } from '../../features/papers/paperRules.js'
import { fetchPrintablePaper } from '../../features/papers/paperService.js'
import { getSetQuestions, SETS } from '../../features/print/paperSets.js'
import PrintLayout from '../../features/print/PrintLayout.jsx'
import { hasOptions } from '../../features/question-bank/questionRules.js'
import { useApiData } from '../../hooks/useApiData.js'
import { formatCode } from '../../lib/format.js'

const DOCUMENTS = [
  { value: '', label: 'Question paper' },
  { value: 'key', label: 'Answer key' },
]

const formatMarks = (marks) => `${marks} ${marks === 1 ? 'mark' : 'marks'}`

function Blank({ label }) {
  return (
    <p className="flex items-end gap-2">
      {label}
      <span className="h-6 grow border-b border-ink" />
    </p>
  )
}

function Options({ options, showCorrect }) {
  return (
    <ol className="mt-2 grid gap-x-8 gap-y-1 sm:grid-cols-2 print:grid-cols-2">
      {options.map(({ id, optionLabel, optionText, isCorrect }) => (
        <li key={id} className={`flex gap-2 ${showCorrect && isCorrect ? 'font-semibold' : ''}`}>
          <span>{optionLabel}.</span>
          <span className="min-w-0 wrap-anywhere">
            {optionText}
            {showCorrect && isCorrect && ' (correct)'}
          </span>
        </li>
      ))}
    </ol>
  )
}

function Answer({ question, isShuffled }) {
  const { questionType, answerKey, markingGuidance } = question
  // An author's key such as "B" means the original letters, not this set's.
  const label = isShuffled && hasOptions(questionType) ? 'Answer key, for the original order' : 'Answer'
  const parts = [
    [label, answerKey],
    ['Marking guidance', markingGuidance],
  ].filter(([, text]) => text)

  if (parts.length === 0 && !hasOptions(questionType)) {
    return <p className="mt-2 text-ink-muted">No answer key was written for this question.</p>
  }
  return parts.map(([name, text]) => (
    <p key={name} className="mt-2 wrap-anywhere whitespace-pre-line">
      <span className="font-semibold">{name}:</span> {text}
    </p>
  ))
}

function Paper({ paper, set, isKey }) {
  const questions = getSetQuestions(paper, set)
  const total = paper.totalMarks ?? questions.reduce((sum, { maxMarks }) => sum + maxMarks, 0)

  return (
    <article className="border bg-surface p-6 text-ink sm:p-10 print:border-0 print:p-0">
      <header className="border-b border-ink pb-4">
        {!['approved', 'released'].includes(paper.status) && (
          <p className="mb-2 font-semibold">{formatCode(paper.status)}: not approved for use</p>
        )}
        <h1 className="text-xl font-semibold wrap-anywhere">{paper.paperTitle}</h1>
        <p className="mt-1">
          {[
            paper.courseCode,
            `version ${paper.versionNumber}`,
            set && `set ${set}`,
            `total ${formatMarks(total)}`,
          ]
            .filter(Boolean)
            .join(', ')}
        </p>
        {isKey ? (
          <p className="mt-2 font-semibold">Answer key. Confidential.</p>
        ) : (
          <div className="mt-4 grid gap-x-8 gap-y-2 sm:grid-cols-2 print:grid-cols-2">
            <Blank label="Name" />
            <Blank label="Student number" />
            <Blank label="Date" />
            <Blank label="Time allowed" />
          </div>
        )}
      </header>
      <ol>
        {questions.map((question, index) => (
          <li key={question.id} className="flex gap-3 py-4 leading-6 break-inside-avoid">
            <span className="w-6 shrink-0 font-semibold">{index + 1}.</span>
            <div className="min-w-0 grow">
              <p className="wrap-anywhere whitespace-pre-line">{question.prompt}</p>
              {question.options.length > 0 && (
                <Options options={question.options} showCorrect={isKey} />
              )}
              {isKey && <Answer question={question} isShuffled={Boolean(set)} />}
            </div>
            <span className="shrink-0 font-medium">{formatMarks(question.maxMarks)}</span>
          </li>
        ))}
      </ol>
      {questions.length === 0 && <p className="py-4">This version has no questions.</p>}
    </article>
  )
}

export default function PaperPrintPage() {
  const { paperId, versionId } = useParams()
  const [searchParams, setSearchParams] = useSearchParams()
  const fetchThis = useCallback(() => fetchPrintablePaper(versionId), [versionId])
  const { data: paper, error, reload } = useApiData(fetchThis)

  const set = SETS.some(({ value }) => value === searchParams.get('set')) ? searchParams.get('set') : ''
  const isKey = Boolean(paper?.includesAnswers) && searchParams.get('document') === 'key'

  function choose(name, value) {
    const next = new URLSearchParams(searchParams)
    if (value) next.set(name, value)
    else next.delete(name)
    setSearchParams(next, { replace: true })
  }

  const isReady = paper && !error
  return (
    <PrintLayout
      title={paper ? `${paper.paperTitle}${set && ` set ${set}`}${isKey ? ' answer key' : ''}` : 'Paper'}
      backTo={`${getPaperPath(paperId)}${paper ? `?version=${paper.versionNumber}` : ''}`}
      backLabel="Back to paper"
      options={
        isReady && (
          <>
            {paper.includesAnswers && (
              <SelectField
                label="Document"
                options={DOCUMENTS}
                value={isKey ? 'key' : ''}
                onChange={(event) => choose('document', event.target.value)}
              />
            )}
            <SelectField
              label="Paper set"
              options={SETS}
              value={set}
              onChange={(event) => choose('set', event.target.value)}
            />
          </>
        )
      }
    >
      {isReady ? (
        <>
          {set && (
            <p className="mb-4 leading-6 text-ink-muted print:hidden">
              Each set has its own fixed order of questions and options. Check options such as “all
              of the above”, and print the answer key of the same set.
            </p>
          )}
          <Paper paper={paper} set={set} isKey={isKey} />
        </>
      ) : (
        <div className="border bg-surface">
          <LoadState label="Loading paper" error={error} onRetry={reload} />
        </div>
      )}
    </PrintLayout>
  )
}
