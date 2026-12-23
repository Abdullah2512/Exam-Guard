import { useId } from 'react'
import FieldMessage from './FieldMessage.jsx'

export default function TextField({ label, hint, error, trailing, ...inputProps }) {
  const id = useId()
  const messageId = `${id}-message`

  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block font-medium">
        {label}
      </label>
      <div className="relative">
        {/* text-base below sm stops iOS zooming the page on focus. */}
        <input
          id={id}
          aria-invalid={Boolean(error)}
          aria-describedby={error || hint ? messageId : undefined}
          className={`h-11 w-full border bg-surface pl-3 text-base focus:outline-2 focus:-outline-offset-1 sm:text-sm ${
            trailing ? 'pr-11' : 'pr-3'
          } ${error ? 'border-danger focus:outline-danger' : 'border-ink-muted focus:outline-teal'}`}
          {...inputProps}
        />
        {trailing && <div className="absolute inset-y-0 right-0.5 flex items-center">{trailing}</div>}
      </div>
      <FieldMessage id={messageId} error={error} hint={hint} />
    </div>
  )
}
