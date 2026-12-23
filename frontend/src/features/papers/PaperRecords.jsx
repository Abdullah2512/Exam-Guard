import HistoryPanel, { HistoryNote } from '../../components/records/HistoryPanel.jsx'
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

function renderChange({ newStatus, reason }) {
  return (
    <>
      <RecordStatus status={newStatus} />
      <HistoryNote>{reason}</HistoryNote>
    </>
  )
}

export function PaperHistoryPanel({ history }) {
  return <HistoryPanel title="Status history" history={history} renderChange={renderChange} />
}
