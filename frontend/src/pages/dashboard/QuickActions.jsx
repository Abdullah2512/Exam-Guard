import { Link } from 'react-router-dom'
import { findItemByPath } from '../../app/navigation.js'

export default function QuickActions({ actions }) {
  return (
    <nav aria-label="Quick actions" className="flex flex-wrap gap-3">
      {actions.map(({ label, path }) => {
        const { icon: Icon } = findItemByPath(path.split('?')[0])
        return (
          <Link
            key={label}
            to={path}
            className="inline-flex h-11 items-center gap-2.5 border bg-surface px-4 font-medium hover:border-teal hover:bg-teal-light"
          >
            <Icon className="size-4 text-teal" aria-hidden="true" />
            {label}
          </Link>
        )
      })}
    </nav>
  )
}
