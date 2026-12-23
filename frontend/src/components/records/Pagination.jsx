import { formatNumber } from '../../lib/format.js'
import Button from '../ui/Button.jsx'

export default function Pagination({ meta, onPageChange }) {
  const { page, limit, total, totalPages } = meta
  const first = (page - 1) * limit + 1
  const last = Math.min(page * limit, total)

  return (
    <nav
      aria-label="Pages"
      className="flex flex-wrap items-center justify-between gap-3 border-t px-5 py-3"
    >
      <p className="text-ink-muted tabular-nums">
        {formatNumber(first)} to {formatNumber(last)} of {formatNumber(total)}
      </p>
      {totalPages > 1 && (
        <div className="flex gap-3">
          <Button variant="secondary" disabled={page <= 1} onClick={() => onPageChange(page - 1)}>
            Previous
          </Button>
          <Button
            variant="secondary"
            disabled={page >= totalPages}
            onClick={() => onPageChange(page + 1)}
          >
            Next
          </Button>
        </div>
      )}
    </nav>
  )
}
