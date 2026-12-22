import { PanelLeftClose, PanelLeftOpen } from 'lucide-react'
import { toDisplayUser } from '../../features/auth/displayUser.js'
import { useAuth } from '../../features/auth/useAuth.js'
import Avatar from '../ui/Avatar.jsx'
import Logo from '../ui/Logo.jsx'
import SidebarNav from './SidebarNav.jsx'
import UserSummary from './UserSummary.jsx'

/** Persistent sidebar for large screens. */
export default function Sidebar({ collapsed, onToggle }) {
  const ToggleIcon = collapsed ? PanelLeftOpen : PanelLeftClose

  return (
    <aside
      className={`sticky top-0 hidden h-dvh shrink-0 flex-col bg-charcoal lg:flex ${
        collapsed ? 'w-[72px]' : 'w-64'
      }`}
    >
      <div
        className={`flex h-16 shrink-0 items-center border-b border-charcoal-soft ${
          collapsed ? 'justify-center' : 'px-6'
        }`}
      >
        <Logo showName={!collapsed} />
      </div>

      <SidebarNav collapsed={collapsed} />

      <div className="shrink-0 border-t border-charcoal-soft p-3">
        <button
          type="button"
          onClick={onToggle}
          aria-expanded={!collapsed}
          title={collapsed ? 'Expand sidebar' : undefined}
          className={`flex h-10 w-full items-center gap-3 px-3 text-line hover:bg-charcoal-soft hover:text-surface focus-visible:outline-surface focus-visible:-outline-offset-2 ${
            collapsed ? 'justify-center' : ''
          }`}
        >
          <ToggleIcon className="size-[18px] shrink-0" aria-hidden="true" />
          <span className={collapsed ? 'sr-only' : ''}>
            {collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          </span>
        </button>
      </div>

      <SidebarUser collapsed={collapsed} />
    </aside>
  )
}

export function SidebarUser({ collapsed = false }) {
  const { user } = useAuth()
  const displayUser = toDisplayUser(user)

  return (
    <div
      className={`flex shrink-0 items-center gap-3 bg-charcoal-soft py-3.5 ${
        collapsed ? 'justify-center' : 'px-6'
      }`}
      title={collapsed ? `${displayUser.name}, ${displayUser.role}` : undefined}
    >
      <Avatar initials={displayUser.initials} />
      {!collapsed && <UserSummary user={displayUser} inverted />}
    </div>
  )
}
