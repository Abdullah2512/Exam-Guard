import { NavLink } from 'react-router-dom'
import { ACADEMICS_PATH, entities } from '../../features/academic/entities.jsx'

export default function AcademicTabs() {
  return (
    <nav aria-label="Academic records" className="border-b">
      <ul className="flex flex-wrap gap-x-6">
        {entities.map(({ resource, label }) => (
          <li key={resource}>
            <NavLink
              to={`${ACADEMICS_PATH}/${resource}`}
              className={({ isActive }) =>
                `-mb-px flex h-11 items-center border-b-2 font-medium ${
                  isActive
                    ? 'border-teal text-teal'
                    : 'border-transparent text-ink-muted hover:text-ink'
                }`
              }
            >
              {label}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  )
}
