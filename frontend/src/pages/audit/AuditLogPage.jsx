import { useCallback } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { getRecordLink } from '../../app/recordPaths.js'
import DetailHeader from '../../components/records/DetailHeader.jsx'
import DetailList from '../../components/records/DetailList.jsx'
import Button from '../../components/ui/Button.jsx'
import LoadState from '../../components/ui/LoadState.jsx'
import Panel from '../../components/ui/Panel.jsx'
import { AUDIT_PATH, describeAction, describeArea } from '../../features/audit/auditRules.js'
import { fetchAuditLog } from '../../features/audit/auditService.js'
import { useAuth } from '../../features/auth/useAuth.js'
import { useApiData } from '../../hooks/useApiData.js'
import { formatCode, formatDateTime } from '../../lib/format.js'

const linkClasses = 'text-teal hover:underline'

/** "newStatus" and "row_count" both become words. */
const formatKey = (key) =>
  formatCode(key.replace(/([a-z])([A-Z])/g, '$1_$2').toLowerCase()).replace(/\bids?\b/g, (id) => id.toUpperCase())

function formatValue(value) {
  if (value === null || value === '') return 'None'
  if (typeof value === 'boolean') return value ? 'Yes' : 'No'
  if (Array.isArray(value) && value.every((item) => typeof item !== 'object')) {
    return value.length > 0 ? value.join(', ') : 'None'
  }
  return typeof value === 'object' ? JSON.stringify(value, null, 2) : String(value)
}

export default function AuditLogPage() {
  const { entryId } = useParams()
  const { user } = useAuth()
  const navigate = useNavigate()
  const fetchThis = useCallback(() => fetchAuditLog(entryId), [entryId])
  const { data: entry, error, isLoading, reload } = useApiData(fetchThis)

  if (isLoading || error) {
    return (
      <div className="border bg-surface">
        <LoadState label="Loading the entry" error={error} onRetry={reload} />
        {error && (
          <div className="px-5 pb-5">
            <Button variant="secondary" onClick={() => navigate(AUDIT_PATH)}>
              Back to audit logs
            </Button>
          </div>
        )}
      </div>
    )
  }

  const { action, actorUserId, actorName, actorEmail, entityType, entityId, metadata } = entry
  const recordPath = getRecordLink(entityType, entityId, user)
  const details = Object.entries(metadata ?? {})

  return (
    <div className="space-y-6">
      <DetailHeader
        backTo={AUDIT_PATH}
        backLabel="Audit logs"
        title={describeAction(action)}
        subtitle={`${describeArea(action)}, ${formatDateTime(entry.eventAt)}`}
      />
      <Panel title="Entry">
        <DetailList
          items={[
            [
              'User',
              actorUserId ? (
                <Link to={`/users/${actorUserId}`} className={linkClasses}>
                  {actorName ?? actorUserId}
                </Link>
              ) : (
                'Not signed in'
              ),
            ],
            ['Email', actorEmail ?? 'None'],
            ['Record type', formatCode(entityType)],
            [
              'Record',
              recordPath ? (
                <Link to={recordPath} className={linkClasses}>
                  Open the record
                </Link>
              ) : (
                (entityId ?? 'None')
              ),
            ],
            ['IP address', entry.ipAddress ?? 'Not recorded'],
            ['Browser or app', entry.userAgent ?? 'Not recorded'],
            ['Action code', action],
          ]}
        />
      </Panel>
      <Panel title="Details" description="What the server recorded with this action">
        {details.length > 0 ? (
          <DetailList items={details.map(([key, value]) => [formatKey(key), formatValue(value)])} />
        ) : (
          <p className="p-5 text-ink-muted">Nothing else was recorded.</p>
        )}
      </Panel>
    </div>
  )
}
