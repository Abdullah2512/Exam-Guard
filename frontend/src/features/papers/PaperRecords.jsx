import DataTable from '../../components/ui/DataTable.jsx'
import { foldLastColumn } from '../../components/ui/foldLastColumn.jsx'
import Panel from '../../components/ui/Panel.jsx'
import RecordStatus from '../../components/ui/RecordStatus.jsx'
import { formatDateTime } from '../../lib/format.js'

export function ReviewsPanel({ reviews }) {
  return (
    <Panel title="Moderator feedback">
      <ul>
        {reviews.map(({ id, decision, comments, moderatorName, reviewedAt }) => (
          <li key={id} className="p-5 not-first:border-t">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
              <RecordStatus status={decision} />
              <p className="text-ink-muted">
                {moderatorName}, {formatDateTime(reviewedAt)}
              </p>
            </div>
            <p className="mt-3 leading-6 wrap-anywhere whitespace-pre-line">
              {comments ?? 'No comments were added.'}
            </p>
          </li>
        ))}
      </ul>
    </Panel>
  )
}

const historyColumns = foldLastColumn(
  {
    key: 'change',
    header: 'Change',
    className: 'w-full',
    render: ({ newStatus, reason }) => (
      <>
        <RecordStatus status={newStatus} />
        {reason && <p className="mt-2 leading-6 wrap-anywhere whitespace-pre-line">{reason}</p>}
      </>
    ),
  },
  {
    key: 'when',
    header: 'By',
    render: ({ changedByName, changedAt }) => (
      <>
        <p className="font-medium">{changedByName ?? 'Unknown'}</p>
        <p className="mt-0.5 text-xs whitespace-nowrap text-ink-muted">{formatDateTime(changedAt)}</p>
      </>
    ),
  },
)

export function HistoryPanel({ history }) {
  return (
    <Panel title="Status history">
      <DataTable caption="Status history" columns={historyColumns} rows={history} />
    </Panel>
  )
}
