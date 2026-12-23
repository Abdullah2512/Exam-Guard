import { NavLink } from 'react-router-dom'

/** Links between a module's lists. tabs: { label, path, end? } */
export default function RecordTabs({ label, tabs }) {
  return (
    <nav aria-label={label} className="border-b">
      <ul className="flex flex-wrap gap-x-6">
        {tabs.map((tab) => (
          <li key={tab.path}>
            <NavLink
              to={tab.path}
              end={tab.end}
              className={({ isActive }) =>
                `-mb-px flex h-11 items-center border-b-2 font-medium ${
                  isActive
                    ? 'border-teal text-teal'
                    : 'border-transparent text-ink-muted hover:text-ink'
                }`
              }
            >
              {tab.label}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  )
}
