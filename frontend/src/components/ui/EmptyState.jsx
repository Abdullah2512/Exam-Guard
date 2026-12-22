import { Link } from 'react-router-dom'
import { DASHBOARD_PATH } from '../../app/navigation.js'

export default function EmptyState({ icon: Icon, title, showBackLink = true, children }) {
  return (
    <section className="border bg-surface px-6 py-16 sm:px-10">
      <div className="max-w-lg">
        <span className="flex size-12 items-center justify-center bg-teal-light text-teal">
          <Icon className="size-6" aria-hidden="true" />
        </span>
        <h2 className="mt-5 text-xl font-semibold tracking-tight">{title}</h2>
        <div className="mt-2 leading-6 text-ink-muted">{children}</div>
        {showBackLink && (
          <Link
            to={DASHBOARD_PATH}
            className="mt-6 inline-flex h-10 items-center bg-teal px-4 font-medium text-surface hover:bg-charcoal"
          >
            Back to dashboard
          </Link>
        )}
      </div>
    </section>
  )
}
