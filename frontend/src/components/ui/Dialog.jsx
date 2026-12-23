import { X } from 'lucide-react'
import { useEffect, useId, useRef } from 'react'
import IconButton from './IconButton.jsx'

/**
 * Modal dialog, open for as long as it is mounted. The native element provides
 * the focus trap and inert background. `busy` blocks closing during a request.
 */
export default function Dialog({ title, description, busy = false, onClose, children }) {
  const dialogRef = useRef(null)
  const openerRef = useRef(null)
  const titleId = useId()

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog.open) {
      openerRef.current = document.activeElement
      dialog.showModal()
    }
    return () => openerRef.current?.focus()
  }, [])

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      onCancel={(event) => {
        if (event.target === event.currentTarget && busy) event.preventDefault()
      }}
      onClose={onClose}
      className="m-auto max-h-[calc(100dvh-2rem)] w-[calc(100vw-2rem)] max-w-xl flex-col border bg-surface text-ink open:flex backdrop:bg-charcoal/60"
    >
      <header className="flex shrink-0 items-start justify-between gap-4 border-b py-4 pr-3 pl-5 sm:pl-6">
        <div className="min-w-0">
          <h2 id={titleId} className="text-lg font-semibold tracking-tight wrap-anywhere">
            {title}
          </h2>
          {description && <p className="mt-1 text-ink-muted">{description}</p>}
        </div>
        <IconButton
          icon={X}
          label="Close"
          disabled={busy}
          onClick={onClose}
          className="-mt-1.5 text-ink-muted hover:bg-canvas hover:text-ink"
        />
      </header>
      {children}
    </dialog>
  )
}
