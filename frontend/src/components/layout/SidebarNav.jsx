import { NavLink } from 'react-router-dom'
import { getNavigationForUser } from '../../app/navigation.js'
import { useAuth } from '../../features/auth/useAuth.js'

function SidebarLink({ item, collapsed, onNavigate }) {
  const { icon: Icon, label, path } = item

  return (
    <NavLink
      to={path}
      onClick={onNavigate}
      title={collapsed ? label : undefined}
      className={({ isActive }) =>
        `flex h-10 items-center gap-3 px-3 font-medium focus-visible:outline-surface focus-visible:-outline-offset-2 ${
          collapsed ? 'justify-center' : ''
        } ${
          isActive
            ? 'bg-teal text-surface'
            : 'text-line hover:bg-charcoal-soft hover:text-surface'
        }`
      }
    >
      <Icon className="size-[18px] shrink-0" aria-hidden="true" />
      <span className={collapsed ? 'sr-only' : 'truncate'}>{label}</span>
    </NavLink>
  )
}

export default function SidebarNav({ collapsed = false, onNavigate }) {
  const { user } = useAuth()

  return (
    <nav aria-label="Main" className="min-h-0 flex-1 overflow-y-auto px-3 py-4 [scrollbar-color:var(--color-ink-muted)_transparent] [scrollbar-width:thin]">
      {getNavigationForUser(user).map((group, index) => (
        <div
          key={group.label ?? 'overview'}
          className={
            index === 0 ? '' : collapsed ? 'mt-2 border-t border-charcoal-soft pt-2' : 'mt-4'
          }
        >
          {group.label && !collapsed && (
            <p className="mb-1 px-3 text-xs text-line/70">{group.label}</p>
          )}
          {/* relative keeps sr-only labels inside the scrolling nav */}
          <ul className="relative">
            {group.items.map((item) => (
              <li key={item.path}>
                <SidebarLink item={item} collapsed={collapsed} onNavigate={onNavigate} />
              </li>
            ))}
          </ul>
        </div>
      ))}
    </nav>
  )
}
