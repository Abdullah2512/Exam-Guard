import { X } from 'lucide-react'
import IconButton from '../ui/IconButton.jsx'
import RecordPicker from './RecordPicker.jsx'

/** Choice of several existing records; `value` is a list of { id, label }. */
export default function RecordMultiPicker({ value, onChange, ...pickerProps }) {
  function add(id, option) {
    if (id && !value.some((item) => item.id === id)) {
      onChange([...value, { id, label: option.label }])
    }
  }

  return (
    <div>
      <RecordPicker {...pickerProps} value="" onChange={add} clearable={false} />
      {value.length > 0 && (
        <ul className="mt-2 border">
          {value.map(({ id, label }) => (
            <li key={id} className="flex items-center justify-between gap-3 pl-3 not-first:border-t">
              <span className="min-w-0 py-2 wrap-anywhere">{label}</span>
              <IconButton
                icon={X}
                label={`Remove ${label}`}
                onClick={() => onChange(value.filter((item) => item.id !== id))}
                className="text-ink-muted hover:text-ink"
              />
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
