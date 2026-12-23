import { ChevronRight } from 'lucide-react'
import { Link } from 'react-router-dom'
import Panel from '../../components/ui/Panel.jsx'
import { formatNumber } from '../../lib/format.js'

const rowClasses = 'flex items-center gap-3 px-5 py-3.5'

/** Items: { label, value, path? }. A path turns the row into a link. */
export default function CountList({ title, description, items }) {
  return (
    <Panel title={title} description={description}>
      <ul className="divide-y">
        {items.map(({ label, value, path }) => {
          const content = (
            <>
              <span className="min-w-0 flex-1">{label}</span>
              <span className="text-base font-semibold tabular-nums">{formatNumber(value)}</span>
            </>
          )
          return (
            <li key={label}>
              {path ? (
                <Link
                  to={path}
                  className={`${rowClasses} hover:bg-canvas focus-visible:-outline-offset-2`}
                >
                  {content}
                  <ChevronRight className="size-4 shrink-0 text-ink-muted" aria-hidden="true" />
                </Link>
              ) : (
                <div className={rowClasses}>{content}</div>
              )}
            </li>
          )
        })}
      </ul>
    </Panel>
  )
}
