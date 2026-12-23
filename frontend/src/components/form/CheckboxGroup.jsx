import { useId } from 'react'
import FieldMessage from '../ui/FieldMessage.jsx'

/** `value` is an array of the checked options' values. */
export default function CheckboxGroup({ label, name, options, value, onChange, hint, error }) {
  const messageId = `${useId()}-message`

  function toggle(option, checked) {
    onChange(checked ? [...value, option] : value.filter((item) => item !== option))
  }

  return (
    <fieldset aria-describedby={error || hint ? messageId : undefined}>
      <legend className="mb-1.5 font-medium">{label}</legend>
      <div className={`grid border sm:grid-cols-2 ${error ? 'border-danger' : 'border-ink-muted'}`}>
        {options.map((option) => (
          <label
            key={option.value}
            className={`flex min-h-11 items-center gap-3 px-3 ${
              option.disabled ? 'text-ink-muted' : 'cursor-pointer hover:bg-canvas'
            }`}
          >
            <input
              type="checkbox"
              name={name}
              checked={value.includes(option.value)}
              disabled={option.disabled}
              aria-invalid={Boolean(error)}
              onChange={(event) => toggle(option.value, event.target.checked)}
              className="size-4 shrink-0 accent-teal"
            />
            {option.label}
          </label>
        ))}
      </div>
      <FieldMessage id={messageId} error={error} hint={hint} />
    </fieldset>
  )
}
