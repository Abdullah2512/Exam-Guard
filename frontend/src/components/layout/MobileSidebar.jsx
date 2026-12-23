import { X } from 'lucide-react'
import { useEffect, useRef } from 'react'
import IconButton from '../ui/IconButton.jsx'
import Logo from '../ui/Logo.jsx'
import { SidebarUser } from './Sidebar.jsx'
import SidebarNav from './SidebarNav.jsx'

const DESKTOP_QUERY = '(min-width: 64rem)'

/**
 * Navigation drawer for small screens. The native modal dialog provides the
 * focus trap, Escape handling and inert background.
 */
export default function MobileSidebar({ open, onClose }) {
  const dialogRef = useRef(null)

  useEffect(() => {
    const dialog = dialogRef.current
    if (open && !dialog.open) dialog.showModal()
    if (!open && dialog.open) dialog.close()
  }, [open])

  // Close when the persistent sidebar takes over, e.g. after rotating a tablet.
  useEffect(() => {
    const query = window.matchMedia(DESKTOP_QUERY)
    const handleChange = (event) => event.matches && onClose()
    query.addEventListener('change', handleChange)
    return () => query.removeEventListener('change', handleChange)
  }, [onClose])

  return (
    <dialog
      ref={dialogRef}
      aria-label="Navigation menu"
      onClose={onClose}
      onClick={(event) => event.target === event.currentTarget && onClose()}
      className="m-0 h-dvh max-h-none w-72 max-w-[85vw] bg-charcoal backdrop:bg-charcoal/60"
    >
      <div className="flex h-full flex-col">
        <div className="flex h-16 shrink-0 items-center justify-between border-b border-charcoal-soft pr-3 pl-6">
          <Logo />
          <IconButton
            icon={X}
            label="Close navigation"
            onClick={onClose}
            className="text-line hover:bg-charcoal-soft hover:text-surface focus-visible:outline-surface"
          />
        </div>
        <SidebarNav onNavigate={onClose} />
        <SidebarUser />
      </div>
    </dialog>
  )
}
