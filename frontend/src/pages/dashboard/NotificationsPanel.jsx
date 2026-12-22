import LoadState from '../../components/ui/LoadState.jsx'
import Panel from '../../components/ui/Panel.jsx'
import { fetchLatestNotifications } from '../../features/dashboard/dashboardService.js'
import { useApiData } from '../../hooks/useApiData.js'
import { formatDate, formatTime } from '../../lib/format.js'

function NotificationList({ notifications }) {
  if (notifications.length === 0) {
    return <p className="p-5 text-ink-muted">You have no notifications.</p>
  }

  return (
    <ul className="divide-y">
      {notifications.map(({ id, title, message, createdAt, isRead }) => (
        <li key={id} className="flex gap-3 px-5 py-3.5">
          <span
            className={`mt-1.5 size-2 shrink-0 ${isRead ? 'bg-line' : 'bg-teal'}`}
            aria-hidden="true"
          />
          <div className="min-w-0">
            <p className="font-medium wrap-anywhere">
              {!isRead && <span className="sr-only">Unread: </span>}
              {title}
            </p>
            <p className="mt-0.5 wrap-anywhere text-ink-muted">{message}</p>
            <time dateTime={createdAt} className="mt-1 block text-xs text-ink-muted">
              {formatDate(createdAt)}, {formatTime(createdAt)}
            </time>
          </div>
        </li>
      ))}
    </ul>
  )
}

export default function NotificationsPanel({ unreadCount }) {
  const { data, error, isLoading, reload } = useApiData(fetchLatestNotifications)

  return (
    <Panel title="Notifications" description={`${unreadCount} unread`}>
      {isLoading || error ? (
        <LoadState label="Loading notifications" error={error} onRetry={reload} />
      ) : (
        <NotificationList notifications={data} />
      )}
    </Panel>
  )
}
