import { X } from 'lucide-react'
import { getControlClasses } from '../../components/form/controlClasses.js'
import RecordPicker from '../../components/form/RecordPicker.jsx'
import IconButton from '../../components/ui/IconButton.jsx'
import { validateMarks } from '../question-bank/marks.js'

/** Form control for questions to add; `value` is a list of { id, label, marks }. */
export default function SelectedQuestionsField({ value, onChange, error, ...pickerProps }) {
  function add(id, { label, marks }) {
    if (!value.some((question) => question.id === id)) onChange([...value, { id, label, marks }])
  }

  return (
    <div>
      <RecordPicker {...pickerProps} error={error} value="" onChange={add} />
      {value.length > 0 && (
        <ol className="mt-3 border">
          {value.map(({ id, label, marks }, index) => (
            <li key={id} className="flex items-start gap-2 py-2 pl-3 not-first:border-t">
              <span className="min-w-0 grow py-2 wrap-anywhere">
                {index + 1}. {label}
              </span>
              <input
                type="text"
                inputMode="decimal"
                value={marks}
                aria-label={`Marks for question ${index + 1}`}
                title="Marks"
                aria-invalid={Boolean(error && validateMarks(marks))}
                onChange={(event) =>
                  onChange(
                    value.map((question) =>
                      question.id === id ? { ...question, marks: event.target.value } : question,
                    ),
                  )
                }
                className={`max-w-20 shrink-0 pr-3 ${getControlClasses(error && validateMarks(marks))}`}
              />
              <IconButton
                icon={X}
                label={`Remove question ${index + 1}`}
                onClick={() => onChange(value.filter((question) => question.id !== id))}
                className="text-ink-muted hover:text-ink"
              />
            </li>
          ))}
        </ol>
      )}
    </div>
  )
}
