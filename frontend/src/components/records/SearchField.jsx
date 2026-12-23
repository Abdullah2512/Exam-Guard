import { Search } from 'lucide-react'
import { useEffect, useId, useRef, useState } from 'react'

const DELAY = 300

/** Search box that reports a change once typing pauses. */
export default function SearchField({ label, value, onChange }) {
  const id = useId()
  const timer = useRef(null)
  // Holds the text being typed; otherwise the box follows `value`.
  const [draft, setDraft] = useState(null)

  useEffect(() => () => clearTimeout(timer.current), [])

  function handleChange(event) {
    const text = event.target.value
    setDraft(text)
    clearTimeout(timer.current)
    timer.current = setTimeout(() => onChange(text), DELAY)
  }

  function commit() {
    clearTimeout(timer.current)
    if (draft !== null && draft !== value) onChange(draft)
    setDraft(null)
  }

  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block font-medium">
        {label}
      </label>
      <div className="relative">
        <Search
          className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-muted"
          aria-hidden="true"
        />
        <input
          id={id}
          type="search"
          maxLength={100}
          value={draft ?? value}
          onChange={handleChange}
          onBlur={commit}
          onKeyDown={(event) => event.key === 'Enter' && commit()}
          className="h-11 w-full border border-ink-muted bg-surface pr-3 pl-9 text-base focus:outline-2 focus:-outline-offset-1 focus:outline-teal sm:text-sm"
        />
      </div>
    </div>
  )
}
