/** Seating-grid mark: one assigned seat in a room of nine. */
export default function Logo({ showName = true }) {
  return (
    <span className="flex items-center gap-3">
      <span className="grid size-7 shrink-0 grid-cols-3 gap-0.5" aria-hidden="true">
        {Array.from({ length: 9 }, (_, seat) => (
          <span key={seat} className={seat === 4 ? 'bg-teal' : 'bg-surface'} />
        ))}
      </span>
      <span
        className={
          showName ? 'text-base font-semibold tracking-tight text-surface' : 'sr-only'
        }
      >
        ExamGuard
      </span>
    </span>
  )
}
