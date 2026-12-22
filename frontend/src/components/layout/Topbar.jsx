import { Bell, Menu, Search } from 'lucide-react'
import { demoUser } from '../../lib/demoUser.js'
import Avatar from '../ui/Avatar.jsx'
import IconButton from '../ui/IconButton.jsx'
import Breadcrumb from './Breadcrumb.jsx'
import UserSummary from './UserSummary.jsx'

const iconButtonClasses = 'text-ink-muted hover:bg-canvas hover:text-ink'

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

      {/* Visual only: search is not connected yet. */}
      <div role="search" className="relative hidden w-56 md:block xl:w-80">
        <Search
          className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-muted"
          aria-hidden="true"
        />
        <input
          type="search"
          aria-label="Search"
          placeholder="Search exams, courses"
          className="h-10 w-full border bg-canvas pr-3 pl-9 placeholder:text-ink-muted focus:border-teal focus:bg-surface focus:outline-none"
        />
      </div>

      <IconButton icon={Bell} label="Notifications" className={iconButtonClasses} />

      <div className="flex items-center gap-3 sm:border-l sm:pl-4">
        <Avatar initials={demoUser.initials} />
        <UserSummary user={demoUser} className="hidden xl:block" />
      </div>
    </header>
  )
}
