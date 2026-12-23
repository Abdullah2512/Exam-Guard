import { ChevronDown } from 'lucide-react'
import { useId } from 'react'
import FieldMessage from '../ui/FieldMessage.jsx'
import { getControlClasses } from './controlClasses.js'

/** `emptyLabel` adds a first option with no value, such as "All statuses". */
export default function SelectField({ label, options, emptyLabel, hint, error, ...props }) {
  const id = useId()
  const messageId = `${id}-message`

  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block font-medium">
        {label}
      </label>
      <div className="relative">
        <select
          id={id}
          aria-invalid={Boolean(error)}
          aria-describedby={error || hint ? messageId : undefined}
          className={`appearance-none pr-10 ${getControlClasses(error)}`}
          {...props}
        >
          {emptyLabel && <option value="">{emptyLabel}</option>}
          {options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
        <ChevronDown
          className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-ink-muted"
          aria-hidden="true"
        />
      </div>
      <FieldMessage id={messageId} error={error} hint={hint} />
    </div>
  )
}
