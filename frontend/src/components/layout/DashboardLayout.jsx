import { useCallback, useState } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import { navigationItems } from '../../app/navigation.js'
import MobileSidebar from './MobileSidebar.jsx'
import Sidebar from './Sidebar.jsx'
import Topbar from './Topbar.jsx'

export default function DashboardLayout() {
  const [collapsed, setCollapsed] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const { pathname } = useLocation()

  const closeMenu = useCallback(() => setMenuOpen(false), [])

  // Match on the path segment so future nested routes keep their module title.
  const currentItem = navigationItems.find(
    ({ path }) => pathname === path || pathname.startsWith(`${path}/`),
  )
  const title = currentItem?.label ?? 'Page not found'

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
        <Topbar title={title} onOpenMenu={() => setMenuOpen(true)} />
        <main
          id="main-content"
          tabIndex={-1}
          className="mx-auto w-full max-w-[1600px] flex-1 p-4 outline-none sm:p-6 lg:p-8"
        >
          <Outlet />
        </main>
      </div>
    </div>
  )
}
