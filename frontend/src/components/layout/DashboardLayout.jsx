import { useCallback, useState } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import { findItemByPath, getItemForUser } from '../../app/navigation.js'
import { useAuth } from '../../features/auth/useAuth.js'
import UnreadProvider from '../../features/notifications/UnreadProvider.jsx'
import MobileSidebar from './MobileSidebar.jsx'
import Sidebar from './Sidebar.jsx'
import Topbar from './Topbar.jsx'

function getPageTitle(pathname, user) {
  const item = findItemByPath(pathname)
  if (!item) return 'Page not found'
  return getItemForUser(item, user)?.label ?? 'No access'
}

export default function DashboardLayout() {
  const { user } = useAuth()
  const [collapsed, setCollapsed] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const { pathname } = useLocation()

  const closeMenu = useCallback(() => setMenuOpen(false), [])

  const title = getPageTitle(pathname, user)

  return (
    <div className="flex min-h-dvh">
      <title>{`${title} | ExamGuard`}</title>
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-20 focus:bg-teal focus:px-4 focus:py-2 focus:text-surface"
      >
        Skip to main content
      </a>

      <Sidebar collapsed={collapsed} onToggle={() => setCollapsed((value) => !value)} />
      <MobileSidebar open={menuOpen} onClose={closeMenu} />

      <div className="flex min-w-0 flex-1 flex-col">
        <UnreadProvider>
          <Topbar title={title} onOpenMenu={() => setMenuOpen(true)} />
          <main
            id="main-content"
            tabIndex={-1}
            className="mx-auto w-full max-w-[1600px] flex-1 p-4 outline-none sm:p-6 lg:p-8"
          >
            <Outlet />
          </main>
        </UnreadProvider>
      </div>
    </div>
  )
}
