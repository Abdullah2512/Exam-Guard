import { formatDateTime } from '../../lib/format.js'
import DataTable from '../ui/DataTable.jsx'
import { foldLastColumn } from '../ui/foldLastColumn.jsx'
import Panel from '../ui/Panel.jsx'

export function HistoryNote({ children }) {
  return (
    children && (
      <p className="mt-2 leading-6 wrap-anywhere whitespace-pre-line">{children}</p>
    )
  )
}

const authorColumn = {
  key: 'when',
  header: 'By',
  render: ({ changedByName, changedAt }) => (
    <>
      <p className="font-medium">{changedByName ?? 'Unknown'}</p>
      <p className="mt-0.5 text-xs whitespace-nowrap text-ink-muted">{formatDateTime(changedAt)}</p>
    </>
  ),
}

/** A record's changes, newest first. `renderChange(entry)` shows what happened. */
export default function HistoryPanel({ title, history, renderChange }) {
  const columns = foldLastColumn(
    { key: 'change', header: 'Change', className: 'w-full', render: renderChange },
    authorColumn,
  )
  return (
    <Panel title={title}>
      <DataTable caption={title} columns={columns} rows={history} />
    </Panel>
  )
}
