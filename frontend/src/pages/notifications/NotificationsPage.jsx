import { useCallback, useMemo, useState } from 'react'
import RecordList from '../../components/records/RecordList.jsx'
import Alert from '../../components/ui/Alert.jsx'
import Button from '../../components/ui/Button.jsx'
import { foldLastColumn } from '../../components/ui/foldLastColumn.jsx'
import { useToast } from '../../components/ui/toastContext.js'
import {
  fetchNotifications,
  markAllRead,
  markRead,
  NOTIFICATION_TYPES,
} from '../../features/notifications/notificationService.js'
import NotificationText from '../../features/notifications/NotificationText.jsx'
import { useUnread } from '../../features/notifications/unreadContext.js'
import { formatCode } from '../../lib/format.js'

const filters = [
  {
    name: 'read',
    label: 'Status',
    emptyLabel: 'Read and unread',
    options: [
      { value: 'unread', label: 'Unread' },
      { value: 'read', label: 'Read' },
    ],
    toParams: (value) => ({ unreadOnly: value === 'unread' }),
  },
  { name: 'type', label: 'Type', emptyLabel: 'All types', options: NOTIFICATION_TYPES },
]

/** A new function makes the list load again after a change. */
const createFetcher = () => (params) => fetchNotifications(params)

const getColumns = (onMarkRead, isBusy) => {
  const [textColumn, actionColumn] = foldLastColumn(
    {
      key: 'notification',
      header: 'Notification',
      className: 'w-full',
      render: (notification) => <NotificationText notification={notification} />,
    },
    {
      key: 'action',
      header: 'Status',
      className: 'whitespace-nowrap',
      render: ({ id, isRead, title }) =>
        isRead ? (
          <span className="text-ink-muted">Read</span>
        ) : (
          <button
            type="button"
            disabled={isBusy}
            aria-label={`Mark as read: ${title}`}
            onClick={() => onMarkRead(id)}
            className="font-medium text-teal hover:underline disabled:opacity-75"
          >
            Mark as read
          </button>
        ),
    },
  )
  return [
    textColumn,
    {
      key: 'type',
      header: 'Type',
      className: 'hidden whitespace-nowrap @lg:table-cell',
      render: ({ notificationType }) => formatCode(notificationType),
    },
    actionColumn,
  ]
}

export default function NotificationsPage() {
  const showToast = useToast()
  const { unreadCount, refreshUnread } = useUnread()
  const [isBusy, setIsBusy] = useState(false)
  const [fetchPage, setFetchPage] = useState(createFetcher)

  const [error, setError] = useState(null)

  const run = useCallback(
    async (action) => {
      setIsBusy(true)
      setError(null)
      try {
        await action()
      } catch (failure) {
        setError(failure.message)
      } finally {
        setIsBusy(false)
        setFetchPage(createFetcher)
        refreshUnread()
      }
    },
    [refreshUnread],
  )

  const columns = useMemo(() => getColumns((id) => run(() => markRead(id)), isBusy), [run, isBusy])

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight">Notifications</h2>
          <p className="mt-1 leading-6 text-ink-muted">
            {unreadCount === null ? 'Messages sent to you.' : `Messages sent to you, ${unreadCount} unread.`}
          </p>
        </div>
        <Button
          variant="secondary"
          disabled={isBusy || !unreadCount}
          onClick={() =>
            run(async () => {
              const count = await markAllRead()
              showToast(`${count} ${count === 1 ? 'notification' : 'notifications'} marked as read`)
            })
          }
        >
          Mark all as read
        </Button>
      </div>
      {error && <Alert>{error}</Alert>}
      <RecordList
        caption="Notifications"
        fetchPage={fetchPage}
        columns={columns}
        filters={filters}
        emptyText="You have no notifications."
      />
    </div>
  )
}
