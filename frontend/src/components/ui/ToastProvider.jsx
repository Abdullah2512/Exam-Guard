import { CircleCheck, X } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import IconButton from './IconButton.jsx'
import { ToastContext } from './toastContext.js'

const VISIBLE_MS = 6000

export default function ToastProvider({ children }) {
  const [toast, setToast] = useState(null)

  const showToast = useCallback((message) => setToast({ message }), [])

  useEffect(() => {
    if (!toast) return undefined
    const timer = setTimeout(() => setToast(null), VISIBLE_MS)
    return () => clearTimeout(timer)
  }, [toast])

  return (
    <ToastContext value={showToast}>
      {children}
      {/* Always mounted, so screen readers announce text added to it. */}
      <div role="status" className="fixed inset-x-4 bottom-4 z-20 sm:left-auto sm:w-96">
        {toast && (
          <div className="flex items-center gap-3 bg-charcoal py-2 pr-2 pl-4 text-surface">
            <CircleCheck className="size-5 shrink-0" aria-hidden="true" />
            <p className="min-w-0 flex-1 font-medium wrap-anywhere">{toast.message}</p>
            <IconButton
              icon={X}
              label="Dismiss"
              onClick={() => setToast(null)}
              className="text-line hover:text-surface focus-visible:outline-surface"
            />
          </div>
        )}
      </div>
    </ToastContext>
  )
}
