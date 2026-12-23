const toneClasses = {
  success: 'bg-success',
  warning: 'bg-warning',
  danger: 'bg-danger',
  info: 'bg-teal',
  neutral: 'bg-ink-muted',
}

/** The tone colors only the marker, so the label keeps full text contrast. */
export default function StatusBadge({ tone = 'info', children }) {
  return (
    <span className="inline-flex items-center gap-2 border bg-surface px-2 py-1 text-xs font-medium whitespace-nowrap">
      <span className={`size-2 shrink-0 ${toneClasses[tone]}`} aria-hidden="true" />
      {children}
    </span>
  )
}
