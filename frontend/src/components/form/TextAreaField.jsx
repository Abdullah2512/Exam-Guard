import { useId } from 'react'
import FieldMessage from '../ui/FieldMessage.jsx'
import { getControlClasses } from './controlClasses.js'

export default function TextAreaField({ label, hint, error, ...props }) {
  const id = useId()
  const messageId = `${id}-message`

  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block font-medium">
        {label}
      </label>
      <textarea
        id={id}
        rows={4}
        aria-invalid={Boolean(error)}
        aria-describedby={error || hint ? messageId : undefined}
        className={`${getControlClasses(error)} block h-auto resize-y py-2.5 pr-3`}
        {...props}
      />
      <FieldMessage id={messageId} error={error} hint={hint} />
    </div>
  )
}
