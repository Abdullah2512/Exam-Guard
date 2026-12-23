import { Link } from 'react-router-dom'
import { NOTIFICATIONS_PATH } from '../../app/navigation.js'
import LoadState from '../../components/ui/LoadState.jsx'
import Panel from '../../components/ui/Panel.jsx'
import { fetchNotifications } from '../../features/notifications/notificationService.js'
import NotificationText from '../../features/notifications/NotificationText.jsx'
import { useApiData } from '../../hooks/useApiData.js'

const fetchLatest = () => fetchNotifications({ limit: 5 })

export default function NotificationsPanel({ unreadCount }) {
  const { data, error, isLoading, reload } = useApiData(fetchLatest)

  if (isLoading || error) {
    return (
      <Panel title="Notifications" description={`${unreadCount} unread`}>
        <LoadState label="Loading notifications" error={error} onRetry={reload} />
      </Panel>
    )
  }

  return (
    <Panel title="Notifications" description={`${unreadCount} unread`}>
      {data.items.length === 0 ? (
        <p className="p-5 text-ink-muted">You have no notifications.</p>
      ) : (
        <>
          <ul className="divide-y">
            {data.items.map((notification) => (
              <li key={notification.id} className="px-5 py-3.5">
                <NotificationText notification={notification} />
              </li>
            ))}
          </ul>
          <Link
            to={NOTIFICATIONS_PATH}
            className="block border-t px-5 py-3.5 font-medium text-teal hover:underline focus-visible:-outline-offset-2"
          >
            View all notifications
          </Link>
        </>
      )}
    </Panel>
  )
}
