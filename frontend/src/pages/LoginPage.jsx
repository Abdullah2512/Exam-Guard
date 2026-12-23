import Logo from '../components/ui/Logo.jsx'
import LoginForm from '../features/auth/LoginForm.jsx'

const ROWS = 9
const COLUMNS = 7
const ASSIGNED_SEAT = 3 * COLUMNS + 4

/** The logo's seating grid at room scale, with one assigned seat. */
function SeatingPlan() {
  return (
    <div className="grid w-full max-w-xs grid-cols-7 gap-3" aria-hidden="true">
      {Array.from({ length: ROWS * COLUMNS }, (_, seat) => (
        <span
          key={seat}
          className={`aspect-square ${seat === ASSIGNED_SEAT ? 'bg-teal' : 'bg-charcoal-soft'}`}
        />
      ))}
    </div>
  )
}

export default function LoginPage() {
  return (
    <div className="flex min-h-dvh flex-col lg:flex-row">
      <title>Sign in | ExamGuard</title>

      <header className="flex shrink-0 flex-col justify-between gap-10 bg-charcoal px-4 py-5 sm:px-8 lg:w-2/5 lg:max-w-xl lg:p-12">
        <Logo />
        <div className="hidden lg:block">
          <SeatingPlan />
          <p className="mt-10 max-w-xs text-base leading-7 text-line">
            Question papers, seating, invigilation and results, managed in one place.
          </p>
        </div>
      </header>

      <main className="flex flex-1 justify-center px-4 py-10 sm:items-center sm:px-8">
        <div className="w-full max-w-md sm:border sm:bg-surface sm:p-10">
          <h1 className="text-2xl font-semibold tracking-tight">Welcome Back</h1>
          <p className="mt-2 mb-8 leading-6 text-ink-muted">
            Sign in to access your examination management portal.
          </p>
          <LoginForm />
        </div>
      </main>
    </div>
  )
}
