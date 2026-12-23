import { formatNumber } from '../../lib/format.js'

export default function StatCard({ label, value, detail, icon: Icon }) {
  return (
    <div className="flex items-start justify-between gap-4 border bg-surface p-5">
      <dl className="min-w-0">
        <dt className="font-medium text-ink-muted">{label}</dt>
        <dd className="mt-2 text-3xl font-semibold tracking-tight tabular-nums">
          {formatNumber(value)}
        </dd>
        <dd className="mt-1 text-ink-muted">{detail}</dd>
      </dl>
      <span className="flex size-10 shrink-0 items-center justify-center bg-teal-light text-teal">
        <Icon className="size-5" aria-hidden="true" />
      </span>
    </div>
  )
}
