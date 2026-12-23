import { Link } from 'react-router-dom'
import { getRecordLink } from '../../app/recordPaths.js'
import { formatDateTime } from '../../lib/format.js'
import { useAuth } from '../auth/useAuth.js'
import { markRead } from './notificationService.js'
import { useUnread } from './unreadContext.js'

/** A notification's content. Its title links to the record it is about, if the user can open it. */
export default function NotificationText({ notification }) {
  const { user } = useAuth()
  const { refreshUnread } = useUnread()
  const { id, title, message, createdAt, isRead, referenceType, referenceId } = notification
  const path = getRecordLink(referenceType, referenceId, user)

  function handleOpen() {
    // Opening the record matters more, so a failure only leaves this unread.
    if (!isRead) markRead(id).then(refreshUnread, () => {})
  }

  return (
    <div className="flex gap-3">
      <span
        className={`mt-1.5 size-2 shrink-0 ${isRead ? 'bg-line' : 'bg-teal'}`}
        aria-hidden="true"
      />
      <div className="min-w-0">
        <p className={`wrap-anywhere ${isRead ? 'font-medium' : 'font-semibold'}`}>
          {!isRead && <span className="sr-only">Unread: </span>}
          {path ? (
            <Link to={path} onClick={handleOpen} className="text-teal hover:underline">
              {title}
            </Link>
          ) : (
            title
          )}
        </p>
        <p className="mt-0.5 leading-6 wrap-anywhere whitespace-pre-line text-ink-muted">
          {message}
        </p>
        <time dateTime={createdAt} className="mt-1 block text-xs text-ink-muted">
          {formatDateTime(createdAt)}
        </time>
      </div>
    </div>
  )
}
