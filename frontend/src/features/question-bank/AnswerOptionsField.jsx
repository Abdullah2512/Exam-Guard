import { Plus, X } from 'lucide-react'
import { useId } from 'react'
import { getControlClasses } from '../../components/form/controlClasses.js'
import Button from '../../components/ui/Button.jsx'
import FieldMessage from '../../components/ui/FieldMessage.jsx'
import IconButton from '../../components/ui/IconButton.jsx'
import { getOptionLetter, MAX_OPTIONS } from './questionRules.js'

/** Form control for answer options; `value` is a list of { text, isCorrect }. */
export default function AnswerOptionsField({ label, hint, error, value, onChange }) {
  const messageId = `${useId()}-message`

  const update = (index, changes) =>
    onChange(value.map((option, i) => (i === index ? { ...option, ...changes } : option)))

  return (
    <fieldset aria-describedby={error || hint ? messageId : undefined}>
      <legend className="mb-1.5 font-medium">{label}</legend>
      <ul className="space-y-2">
        {value.map(({ text, isCorrect }, index) => {
          const letter = getOptionLetter(index)
          return (
            <li key={letter} className="flex items-center gap-1">
              <label className="flex h-11 shrink-0 cursor-pointer items-center gap-2 pr-2 font-medium">
                <input
                  type="checkbox"
                  checked={isCorrect}
                  aria-label={`Option ${letter} is correct`}
                  onChange={(event) => update(index, { isCorrect: event.target.checked })}
                  className="size-4 shrink-0 accent-teal"
                />
                <span className="w-4 text-center" aria-hidden="true">
                  {letter}
                </span>
              </label>
              <input
                type="text"
                value={text}
                maxLength={1000}
                aria-label={`Option ${letter}`}
                aria-invalid={Boolean(error)}
                onChange={(event) => update(index, { text: event.target.value })}
                className={`min-w-0 pr-3 ${getControlClasses(error)}`}
              />
              <IconButton
                icon={X}
                label={`Remove option ${letter}`}
                onClick={() => onChange(value.filter((_, i) => i !== index))}
                className="text-ink-muted hover:text-ink"
              />
            </li>
          )
        })}
      </ul>
      <FieldMessage id={messageId} error={error} hint={hint} />
      {value.length < MAX_OPTIONS && (
        <Button
          variant="secondary"
          onClick={() => onChange([...value, { text: '', isCorrect: false }])}
          className="mt-3"
        >
          <Plus className="size-4" aria-hidden="true" />
          Add option
        </Button>
      )}
    </fieldset>
  )
}
