import { LoaderCircle } from 'lucide-react'
import Alert from '../../components/ui/Alert.jsx'
import Button from '../../components/ui/Button.jsx'
import { useAuth } from './useAuth.js'

/** Full-page state while a stored session is checked, or if that check fails. */
export default function SessionStatus() {
  const { status, error, retry, logout } = useAuth()

  return (
    <main className="flex min-h-dvh items-center justify-center p-4">
      <title>ExamGuard</title>
      {status === 'error' ? (
        <div className="w-full max-w-md border bg-surface p-6">
          <h1 className="text-xl font-semibold tracking-tight">Your session could not be checked</h1>
          <Alert className="mt-4">{error.message}</Alert>
          <div className="mt-6 flex gap-3">
            <Button onClick={retry}>Try again</Button>
            <Button variant="secondary" onClick={logout}>
              Sign out
            </Button>
          </div>
        </div>
      ) : (
        <p role="status" className="flex items-center gap-3 text-ink-muted">
          <LoaderCircle className="size-5 animate-spin text-teal motion-reduce:animate-none" aria-hidden="true" />
          Checking your session
        </p>
      )}
    </main>
  )
}
