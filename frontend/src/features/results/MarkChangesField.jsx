import { useId } from 'react'
import { getControlClasses } from '../../components/form/controlClasses.js'
import FieldMessage from '../../components/ui/FieldMessage.jsx'
import { getChangeError, getStored, isChanged } from './markChanges.js'

/** Form control for new question marks; `value` is { [question id]: { marks, reason } }. */
export default function MarkChangesField({ label, hint, error, value, questions, onChange }) {
  const id = useId()

  return (
    <fieldset>
      <legend className="mb-1.5 font-medium">{label.replace(' (optional)', '')}</legend>
      <FieldMessage id={`${id}-message`} error={error} hint={hint} />
      <ol className="mt-3 divide-y border">
        {questions.map((question, index) => {
          const change = value[question.id] ?? { marks: getStored(question), reason: '' }
          const problem = error && getChangeError(question, value[question.id])
          const update = (part) => onChange({ ...value, [question.id]: { ...change, ...part } })
          return (
            <li key={question.id} className="p-3">
              <div className="flex items-start justify-between gap-3">
                <label htmlFor={`${id}-${index}`} className="min-w-0 py-2.5 wrap-anywhere">
                  {index + 1}. {question.prompt.slice(0, 100)}
                </label>
                <span className="flex shrink-0 items-center gap-2">
                  <input
                    id={`${id}-${index}`}
                    type="text"
                    inputMode="decimal"
                    value={change.marks}
                    aria-invalid={Boolean(problem)}
                    onChange={(event) => update({ marks: event.target.value })}
                    className={`max-w-20 pr-3 ${getControlClasses(problem)}`}
                  />
                  <span className="text-ink-muted tabular-nums">/ {question.maxMarks}</span>
                </span>
              </div>
              {isChanged(question, change) && (
                <input
                  type="text"
                  value={change.reason}
                  aria-label={`Reason for the new mark of question ${index + 1}`}
                  placeholder="Reason for the new mark"
                  aria-invalid={Boolean(problem)}
                  onChange={(event) => update({ reason: event.target.value })}
                  className={`mt-1 pr-3 placeholder:text-ink-muted ${getControlClasses(problem)}`}
                />
              )}
              {problem && <FieldMessage id={`${id}-${index}-message`} error={problem} />}
            </li>
          )
        })}
      </ol>
    </fieldset>
  )
}
