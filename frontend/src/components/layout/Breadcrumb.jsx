import { Link } from 'react-router-dom'
import { DASHBOARD_PATH } from '../../app/navigation.js'

export default function Breadcrumb({ current }) {
  return (
    <nav aria-label="Breadcrumb" className="hidden sm:block">
      <ol className="flex items-center gap-1.5 text-xs text-ink-muted">
        <li>
          <Link to={DASHBOARD_PATH} className="hover:text-teal hover:underline">
            ExamGuard
          </Link>
        </li>
        <li aria-hidden="true">/</li>
        <li aria-current="page" className="truncate">
          {current}
        </li>
      </ol>
    </nav>
  )
}
