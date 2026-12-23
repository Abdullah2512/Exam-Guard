import { ChevronDown, X } from 'lucide-react'
import { useEffect, useId, useState } from 'react'
import FieldMessage from '../ui/FieldMessage.jsx'
import IconButton from '../ui/IconButton.jsx'
import { getControlClasses } from './controlClasses.js'

const SEARCH_DELAY = 250
const NO_PARAMS = {}

/**
 * Searchable choice of an existing record; `value` is its id. It searches on
 * the server, because lists are paginated and can be long.
 *
 * onChange(id, option) receives '' alone when the choice is cleared.
 * lookup: { fetchPage(params) -> { items, meta }, fetchOne(id) -> record,
 *           toOption(record) -> { id, label, detail? } }
 */
export default function RecordPicker({
  label,
  lookup,
  params = NO_PARAMS,
  value,
  onChange,
  placeholder = 'Search and select',
  emptyText = 'No matches.',
  hint,
  error,
  disabled = false,
  clearable = false,
  floating = false,
}) {
  const id = useId()
  const listId = `${id}-list`
  const messageId = `${id}-message`

  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [activeIndex, setActiveIndex] = useState(0)
  const [selected, setSelected] = useState(null)
  const [result, setResult] = useState({ key: null, options: [], total: 0, error: null })

  const paramsKey = JSON.stringify(params)
  const resultKey = `${paramsKey}|${query.trim()}`
  const isLoading = result.key !== resultKey
  const options = isLoading ? [] : result.options

  // A value set from outside, such as an edit form or the URL, needs its label.
  useEffect(() => {
    if (!value || selected?.id === value) return undefined
    let active = true
    lookup
      .fetchOne(value)
      .then(lookup.toOption, () => ({ id: value, label: 'Unavailable record' }))
      .then((option) => {
        if (active) setSelected(option)
      })
    return () => {
      active = false
    }
  }, [lookup, value, selected?.id])

  useEffect(() => {
    if (!open || !isLoading) return undefined
    let active = true
    const search = query.trim()
    const timer = setTimeout(
      () => {
        lookup
          .fetchPage({ ...JSON.parse(paramsKey), search: search || undefined, limit: 20 })
          .then(
            ({ items, meta }) => ({
              options: items.map(lookup.toOption),
              total: meta.total,
              error: null,
            }),
            (failure) => ({ options: [], total: 0, error: failure.message }),
          )
          .then((outcome) => {
            if (!active) return
            setActiveIndex(0)
            setResult({ ...outcome, key: resultKey })
          })
      },
      search ? SEARCH_DELAY : 0,
    )
    return () => {
      active = false
      clearTimeout(timer)
    }
  }, [open, isLoading, lookup, paramsKey, query, resultKey])

  function openList() {
    if (open) return
    setQuery('')
    setActiveIndex(0)
    // Fetch again on every opening, as records may have been added since.
    setResult((current) => ({ ...current, key: null }))
    setOpen(true)
  }

  function choose(option) {
    setSelected(option)
    setOpen(false)
    onChange(option.id, option)
  }

  function handleKeyDown(event) {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault()
      if (!open) {
        openList()
      } else if (options.length > 0) {
        const step = event.key === 'ArrowDown' ? 1 : -1
        const nextIndex = (activeIndex + step + options.length) % options.length
        setActiveIndex(nextIndex)
        document.getElementById(`${id}-${nextIndex}`)?.scrollIntoView({ block: 'nearest' })
      }
    } else if (event.key === 'Enter' && open) {
      event.preventDefault()
      if (options[activeIndex]) choose(options[activeIndex])
    } else if (event.key === 'Escape' && open) {
      // Close only the list, not the dialog around it.
      event.preventDefault()
      event.stopPropagation()
      setOpen(false)
    }
  }

  const selectedLabel = value ? (selected?.id === value ? selected.label : 'Loading') : ''
  const status = isLoading
    ? 'Searching'
    : (result.error ?? (options.length === 0 ? emptyText : null))

  return (
    <div className="relative">
      <label htmlFor={id} className="mb-1.5 block font-medium">
        {label}
      </label>
      <div className="relative">
        <input
          id={id}
          type="text"
          role="combobox"
          autoComplete="off"
          maxLength={100}
          aria-expanded={open}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={open && options.length > 0 ? `${id}-${activeIndex}` : undefined}
          aria-invalid={Boolean(error)}
          aria-describedby={error || hint ? messageId : undefined}
          disabled={disabled}
          placeholder={open && selectedLabel ? selectedLabel : placeholder}
          value={open ? query : selectedLabel}
          onClick={openList}
          onChange={(event) => {
            openList()
            setQuery(event.target.value)
          }}
          onKeyDown={handleKeyDown}
          onBlur={() => setOpen(false)}
          className={`truncate pr-11 placeholder:text-ink-muted ${getControlClasses(error)}`}
        />
        <div className="absolute inset-y-0 right-0.5 flex items-center">
          {clearable && value ? (
            <IconButton
              icon={X}
              label={`Clear ${label.toLowerCase()}`}
              onClick={() => onChange('')}
              className="text-ink-muted hover:text-ink"
            />
          ) : (
            <ChevronDown className="pointer-events-none mr-2.5 size-4 text-ink-muted" aria-hidden="true" />
          )}
        </div>
      </div>

      {open && (
        <div
          // Keeps focus in the input, so a click lands before the list closes.
          onMouseDown={(event) => event.preventDefault()}
          className={`max-h-60 overflow-y-auto border border-t-0 border-ink-muted bg-surface ${
            floating ? 'absolute inset-x-0 z-10' : ''
          }`}
        >
          <ul id={listId} role="listbox" aria-label={label}>
            {options.map((option, index) => (
              <li
                key={option.id}
                id={`${id}-${index}`}
                role="option"
                aria-selected={option.id === value}
                onMouseEnter={() => setActiveIndex(index)}
                onClick={() => choose(option)}
                className={`cursor-pointer px-3 py-2 ${index === activeIndex ? 'bg-teal-light' : ''}`}
              >
                <span className="block font-medium wrap-anywhere">{option.label}</span>
                {option.detail && (
                  <span className="block text-xs wrap-anywhere text-ink-muted">{option.detail}</span>
                )}
              </li>
            ))}
          </ul>
          {status && (
            <p role="status" className="px-3 py-2.5 text-ink-muted">
              {status}
            </p>
          )}
          {!isLoading && result.total > options.length && (
            <p className="border-t px-3 py-2 text-xs text-ink-muted">
              Showing {options.length} of {result.total}. Type to narrow the list.
            </p>
          )}
        </div>
      )}
      <FieldMessage id={messageId} error={error} hint={hint} />
    </div>
  )
}
