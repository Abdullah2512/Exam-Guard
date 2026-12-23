import { useRef, useState } from 'react'
import Alert from './Alert.jsx'
import Button from './Button.jsx'
import Dialog from './Dialog.jsx'

/** Asks before a consequential action. Stays open and explains if it fails. */
export default function ConfirmDialog({
  title,
  confirmLabel,
  variant = 'danger',
  onConfirm,
  onClose,
  children,
}) {
  const [error, setError] = useState(null)
  const [busy, setBusy] = useState(false)
  const inFlight = useRef(false)

  async function handleConfirm() {
    if (inFlight.current) return
    inFlight.current = true
    setBusy(true)
    setError(null)
    try {
      await onConfirm()
    } catch (failure) {
      setError(failure.message)
    } finally {
      inFlight.current = false
      setBusy(false)
    }
  }

  return (
    <Dialog title={title} busy={busy} onClose={onClose}>
      <div className="overflow-y-auto px-5 py-5 leading-6 sm:px-6">
        {children}
        {error && <Alert className="mt-4">{error}</Alert>}
      </div>
      <div className="flex shrink-0 flex-wrap justify-end gap-3 border-t px-5 py-4 sm:px-6">
        <Button variant="secondary" disabled={busy} onClick={onClose}>
          Go back
        </Button>
        <Button variant={variant} loading={busy} onClick={handleConfirm}>
          {confirmLabel}
        </Button>
      </div>
    </Dialog>
  )
}
