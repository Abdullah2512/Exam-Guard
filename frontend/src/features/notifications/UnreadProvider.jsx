import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { fetchUnreadCount } from './notificationService.js'
import { UnreadContext } from './unreadContext.js'

/** Keeps the unread count current: on each page change, and on return to the browser tab. */
export default function UnreadProvider({ children }) {
  const { pathname } = useLocation()
  const [unreadCount, setUnreadCount] = useState(null)
  const latestRequest = useRef(0)

  const refreshUnread = useCallback(() => {
    const request = ++latestRequest.current
    fetchUnreadCount().then(
      (count) => {
        if (request === latestRequest.current) setUnreadCount(count)
      },
      () => {}, // The count is an extra; pages report their own errors.
    )
  }, [])

  useEffect(refreshUnread, [refreshUnread, pathname])

  useEffect(() => {
    const handleVisibility = () => {
      if (!document.hidden) refreshUnread()
    }
    document.addEventListener('visibilitychange', handleVisibility)
    return () => document.removeEventListener('visibilitychange', handleVisibility)
  }, [refreshUnread])

  const value = useMemo(() => ({ unreadCount, refreshUnread }), [unreadCount, refreshUnread])
  return <UnreadContext value={value}>{children}</UnreadContext>
}
