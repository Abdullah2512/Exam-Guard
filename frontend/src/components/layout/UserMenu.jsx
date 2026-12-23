import { ChevronDown, CircleUserRound, LogOut } from 'lucide-react'
import { Link } from 'react-router-dom'
import { ACCOUNT_PATH } from '../../app/navigation.js'
import { toDisplayUser } from '../../features/auth/displayUser.js'
import { useAuth } from '../../features/auth/useAuth.js'
import Avatar from '../ui/Avatar.jsx'
import UserSummary from './UserSummary.jsx'

const MENU_ID = 'user-menu'

/** The native popover handles Escape, outside clicks and focus return. */
export default function UserMenu() {
  const { user, logout } = useAuth()
  const displayUser = toDisplayUser(user)

  return (
    <>
      <button
        type="button"
        popoverTarget={MENU_ID}
        aria-label={`Account menu for ${displayUser.name}`}
        className="flex items-center gap-3"
      >
        <Avatar initials={displayUser.initials} />
        <UserSummary user={displayUser} className="hidden max-w-40 text-left xl:block" />
        <ChevronDown className="hidden size-4 text-ink-muted sm:block" aria-hidden="true" />
      </button>

      <div
        id={MENU_ID}
        popover="auto"
        className="fixed inset-auto top-16 right-4 m-0 w-64 border bg-surface text-ink sm:right-6 lg:right-8"
      >
        <div className="border-b px-4 py-3">
          <p className="truncate font-medium">{displayUser.name}</p>
          <p className="truncate text-xs text-ink-muted">{displayUser.email}</p>
          <p className="mt-1.5 text-xs text-ink-muted">{displayUser.role}</p>
        </div>
        <Link
          to={ACCOUNT_PATH}
          onClick={() => document.getElementById(MENU_ID).hidePopover()}
          className="flex h-11 items-center gap-3 px-4 font-medium hover:bg-canvas focus-visible:-outline-offset-2"
        >
          <CircleUserRound className="size-4 text-ink-muted" aria-hidden="true" />
          My account
        </Link>
        <button
          type="button"
          onClick={logout}
          className="flex h-11 w-full items-center gap-3 px-4 font-medium hover:bg-canvas focus-visible:-outline-offset-2"
        >
          <LogOut className="size-4 text-ink-muted" aria-hidden="true" />
          Sign out
        </button>
      </div>
    </>
  )
}
