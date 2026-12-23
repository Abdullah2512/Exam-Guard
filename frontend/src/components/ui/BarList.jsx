import { formatNumber } from '../../lib/format.js'

/**
 * Horizontal bar chart in one color, with every value written out.
 * items: { label, detail?, value }. A full bar is `max`, by default the sum of
 * the values, so that each bar shows its share.
 */
export default function BarList({ items, max, unit = '' }) {
  const full = max ?? items.reduce((sum, { value }) => sum + value, 0)

  return (
    <ul className="space-y-3.5 p-5">
      {items.map(({ label, detail, value }) => (
        <li key={label}>
          <div className="flex items-baseline justify-between gap-4">
            <span className="min-w-0 wrap-anywhere">{label}</span>
            <span className="font-semibold tabular-nums">
              {formatNumber(value)}
              {unit}
            </span>
          </div>
          <div className="mt-1.5 h-2 bg-teal-light" aria-hidden="true">
            <div
              className="h-full bg-teal"
              style={{ width: `${full > 0 ? Math.min(100, (value / full) * 100) : 0}%` }}
            />
          </div>
          {detail && <p className="mt-1 text-xs wrap-anywhere text-ink-muted">{detail}</p>}
        </li>
      ))}
    </ul>
  )
}
