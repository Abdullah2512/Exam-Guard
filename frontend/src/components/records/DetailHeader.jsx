import { ArrowLeft } from 'lucide-react'
import { Link } from 'react-router-dom'
import RecordStatus from '../ui/RecordStatus.jsx'

export default function DetailHeader({ backTo, backLabel, title, subtitle, status, children }) {
  return (
    <div>
      <Link
        to={backTo}
        className="inline-flex items-center gap-2 text-ink-muted hover:text-teal hover:underline"
      >
        <ArrowLeft className="size-4" aria-hidden="true" />
        {backLabel}
      </Link>
      <div className="mt-3 flex flex-wrap items-start justify-between gap-x-8 gap-y-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <h2 className="text-2xl font-semibold tracking-tight wrap-anywhere">{title}</h2>
            {status && <RecordStatus status={status} />}
          </div>
          <p className="mt-1 leading-6 wrap-anywhere text-ink-muted">{subtitle}</p>
        </div>
        {children && <div className="flex flex-wrap gap-3">{children}</div>}
      </div>
    </div>
  )
}
