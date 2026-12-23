import { Bell, Menu } from 'lucide-react'
import { Link } from 'react-router-dom'
import { NOTIFICATIONS_PATH } from '../../app/navigation.js'
import { useUnread } from '../../features/notifications/unreadContext.js'
import IconButton from '../ui/IconButton.jsx'
import Breadcrumb from './Breadcrumb.jsx'
import UserMenu from './UserMenu.jsx'

const iconButtonClasses = 'text-ink-muted hover:bg-canvas hover:text-ink'

function NotificationsLink() {
  const { unreadCount } = useUnread()
  const label = unreadCount ? `Notifications, ${unreadCount} unread` : 'Notifications'

  return (
    <Link
      to={NOTIFICATIONS_PATH}
      aria-label={label}
      title={label}
      className={`relative inline-flex size-10 shrink-0 items-center justify-center ${iconButtonClasses}`}
    >
      <Bell className="size-5" aria-hidden="true" />
      {unreadCount > 0 && (
        <span className="absolute top-0.5 right-0 min-w-4.5 bg-teal px-1 text-center text-xs leading-4.5 font-semibold text-surface tabular-nums">
          {unreadCount > 99 ? '99+' : unreadCount}
        </span>
      )}
    </Link>
  )
}

export default function Topbar({ title, onOpenMenu }) {
  return (
    <header className="sticky top-0 z-10 flex h-16 items-center gap-3 border-b bg-surface px-4 sm:px-6 lg:px-8">
      <IconButton
        icon={Menu}
        label="Open navigation"
        onClick={onOpenMenu}
        className={`-ml-2 lg:hidden ${iconButtonClasses}`}
      />

      <div className="min-w-0 flex-1">
        <h1 className="truncate text-lg leading-6 font-semibold tracking-tight">{title}</h1>
        <Breadcrumb current={title} />
      </div>

      <NotificationsLink />

      <div className="sm:border-l sm:pl-4">
        <UserMenu />
      </div>
    </header>
  )
}
