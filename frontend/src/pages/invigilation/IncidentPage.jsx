import { useCallback, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import FormDialog from '../../components/form/FormDialog.jsx'
import DetailHeader from '../../components/records/DetailHeader.jsx'
import DetailList from '../../components/records/DetailList.jsx'
import Button from '../../components/ui/Button.jsx'
import LoadState from '../../components/ui/LoadState.jsx'
import Panel from '../../components/ui/Panel.jsx'
import { useToast } from '../../components/ui/toastContext.js'
import { useAuth } from '../../features/auth/useAuth.js'
import { getExamAccess, getExamPath } from '../../features/exams/examRules.js'
import {
  getNextStatuses,
  getStatusFields,
  INCIDENTS_PATH,
} from '../../features/incidents/incidentRules.js'
import { fetchIncident, updateIncident } from '../../features/incidents/incidentService.js'
import IncidentStatus from '../../features/incidents/IncidentStatus.jsx'
import { useApiData } from '../../hooks/useApiData.js'
import { formatCode, formatDateTime } from '../../lib/format.js'

export default function IncidentPage() {
  const { incidentId } = useParams()
  const { user } = useAuth()
  const navigate = useNavigate()
  const showToast = useToast()
  const [isEditing, setIsEditing] = useState(false)

  const fetchThis = useCallback(() => fetchIncident(incidentId), [incidentId])
  const { data: incident, error, isLoading, reload } = useApiData(fetchThis)

  function closeDialog() {
    setIsEditing(false)
    // Someone else may have dealt with it, which is one reason for a refusal.
    reload()
  }

  if (!incident || error) {
    return (
      <div className="border bg-surface">
        <LoadState label="Loading incident" error={error} onRetry={reload} />
        {error && (
          <div className="px-5 pb-5">
            <Button variant="secondary" onClick={() => navigate(INCIDENTS_PATH)}>
              Back to incidents
            </Button>
          </div>
        )}
      </div>
    )
  }

  const canChange = getExamAccess(user).canManage && getNextStatuses(incident).length > 0

  return (
    <div className="space-y-6" aria-busy={isLoading}>
      <DetailHeader
        backTo={INCIDENTS_PATH}
        backLabel="Incidents"
        title={`${formatCode(incident.category)} incident`}
        subtitle={incident.sessionTitle}
      >
        {canChange && <Button onClick={() => setIsEditing(true)}>Update status</Button>}
      </DetailHeader>

      <Panel title="Report">
        <DetailList
          items={[
            ['Status', <IncidentStatus key="status" status={incident.status} />],
            [
              'Exam',
              <Link
                key="exam"
                to={getExamPath(incident.examSessionId)}
                className="text-teal hover:underline"
              >
                {incident.sessionTitle}
              </Link>,
            ],
            ['Room', incident.roomCode ?? 'Not given'],
            ['Student number', incident.studentNumber ?? 'Not about one student'],
            ['Reported by', incident.reportedByName],
            ['Reported', formatDateTime(incident.reportedAt)],
          ]}
        />
        <div className="border-t p-5">
          <h3 className="text-ink-muted">What happened</h3>
          <p className="mt-1.5 leading-6 wrap-anywhere whitespace-pre-line">{incident.description}</p>
        </div>
      </Panel>
      {incident.resolvedAt && (
        <Panel title="Outcome">
          <p className="p-5 leading-6 wrap-anywhere whitespace-pre-line">{incident.resolutionNotes}</p>
          <p className="border-t p-5 text-ink-muted">
            {formatCode(incident.status)} by {incident.resolvedByName},{' '}
            {formatDateTime(incident.resolvedAt)}
          </p>
        </Panel>
      )}

      {isEditing && (
        <FormDialog
          title="Update status"
          fields={getStatusFields(incident)}
          submitLabel="Save status"
          onSubmit={async (values) => {
            await updateIncident(incidentId, values)
            closeDialog()
            showToast('Incident updated')
          }}
          onClose={closeDialog}
        />
      )}
    </div>
  )
}
