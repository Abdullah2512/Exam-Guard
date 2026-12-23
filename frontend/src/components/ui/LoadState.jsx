import { LoaderCircle } from 'lucide-react'
import Alert from './Alert.jsx'
import Button from './Button.jsx'

/** What to show in place of content while it loads or after it fails. */
export default function LoadState({ label, error, onRetry }) {
  if (error) {
    return (
      <div className="p-5">
        <Alert>{error.message}</Alert>
        <Button variant="secondary" onClick={onRetry} className="mt-4">
          Try again
        </Button>
      </div>
    )
  }

  return (
    <p role="status" className="flex items-center gap-3 p-5 text-ink-muted">
      <LoaderCircle
        className="size-5 animate-spin text-teal motion-reduce:animate-none"
        aria-hidden="true"
      />
      {label}
    </p>
  )
}
