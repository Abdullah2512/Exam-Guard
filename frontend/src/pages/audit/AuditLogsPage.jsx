import RecordList from '../../components/records/RecordList.jsx'
import RecordName from '../../components/records/RecordName.jsx'
import {
  describeAction,
  describeArea,
  getAuditPath,
  RECORD_TYPES,
} from '../../features/audit/auditRules.js'
import { fetchAuditLogs } from '../../features/audit/auditService.js'
import { userLookup } from '../../features/users/userLookup.js'
import { formatCode, formatDateTime } from '../../lib/format.js'

const filters = [
  { name: 'actorUserId', label: 'User', emptyLabel: 'Everyone', lookup: userLookup },
  { name: 'entityType', label: 'Record type', emptyLabel: 'All types', options: RECORD_TYPES },
  { name: 'from', label: 'First day', type: 'date' },
  { name: 'to', label: 'Last day', type: 'date' },
]

const getActor = ({ actorName, actorUserId }) => actorName ?? (actorUserId ? 'Unknown user' : 'Not signed in')

const columns = [
  {
    key: 'action',
    header: 'Action',
    className: 'w-full',
    render: (entry) => (
      <>
        <RecordName to={getAuditPath(entry.id)} detail={describeArea(entry.action)}>
          {describeAction(entry.action)}
        </RecordName>
        <p className="mt-1 text-xs wrap-anywhere @lg:hidden">{getActor(entry)}</p>
        <time dateTime={entry.eventAt} className="mt-1 block text-xs text-ink-muted @lg:hidden">
          {formatDateTime(entry.eventAt)}
        </time>
      </>
    ),
  },
  {
    key: 'actor',
    header: 'User',
    className: 'hidden min-w-48 @lg:table-cell',
    render: (entry) => (
      <>
        <p className="wrap-anywhere">{getActor(entry)}</p>
        {entry.actorEmail && (
          <p className="mt-0.5 text-xs wrap-anywhere text-ink-muted">{entry.actorEmail}</p>
        )}
      </>
    ),
  },
  {
    key: 'record',
    header: 'Record type',
    className: 'hidden whitespace-nowrap @2xl:table-cell',
    render: ({ entityType }) => formatCode(entityType),
  },
  {
    key: 'time',
    header: 'Time',
    className: 'hidden whitespace-nowrap tabular-nums @lg:table-cell',
    render: ({ eventAt }) => <time dateTime={eventAt}>{formatDateTime(eventAt)}</time>,
  },
]

export default function AuditLogsPage() {
  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-semibold tracking-tight">Audit logs</h2>
        <p className="mt-1 leading-6 text-ink-muted">
          Who did what and when, newest first. Entries cannot be changed or removed.
        </p>
      </div>
      <RecordList
        caption="Audit log entries"
        fetchPage={fetchAuditLogs}
        columns={columns}
        filters={filters}
        searchLabel="Search by action"
        emptyText="Nothing has been recorded yet."
      />
    </div>
  )
}
