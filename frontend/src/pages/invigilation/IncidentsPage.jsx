import { Plus } from 'lucide-react'
import { useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import FormDialog from '../../components/form/FormDialog.jsx'
import RecordList from '../../components/records/RecordList.jsx'
import RecordName from '../../components/records/RecordName.jsx'
import Button from '../../components/ui/Button.jsx'
import { foldLastColumn } from '../../components/ui/foldLastColumn.jsx'
import { useToast } from '../../components/ui/toastContext.js'
import { useAuth } from '../../features/auth/useAuth.js'
import { examLookup } from '../../features/exams/examLookups.js'
import { getExamAccess } from '../../features/exams/examRules.js'
import {
  getIncidentPath,
  getReportFields,
  INCIDENT_CATEGORIES,
  INCIDENT_STATUSES,
} from '../../features/incidents/incidentRules.js'
import { fetchIncidents, reportIncident } from '../../features/incidents/incidentService.js'
import IncidentStatus from '../../features/incidents/IncidentStatus.jsx'
import { formatCode, formatDateTime } from '../../lib/format.js'
import InvigilationTabs from './InvigilationTabs.jsx'

const [incidentColumn, statusColumn] = foldLastColumn(
  {
    key: 'incident',
    header: 'Incident',
    className: 'w-full',
    render: ({ id, category, sessionTitle, roomCode, description }) => (
      <>
        <RecordName
          to={getIncidentPath(id)}
          detail={[sessionTitle, roomCode && `room ${roomCode}`].filter(Boolean).join(', ')}
        >
          {formatCode(category)}
        </RecordName>
        <p className="mt-1 line-clamp-2 wrap-anywhere">{description}</p>
      </>
    ),
  },
  { key: 'status', header: 'Status', render: ({ status }) => <IncidentStatus status={status} /> },
)

const columns = [
  incidentColumn,
  {
    key: 'reported',
    header: 'Reported',
    className: 'hidden whitespace-nowrap @2xl:table-cell',
    render: ({ reportedAt, reportedByName }) => (
      <>
        {formatDateTime(reportedAt)}
        <span className="mt-0.5 block text-xs text-ink-muted">{reportedByName}</span>
      </>
    ),
  },
  statusColumn,
]

const filters = [
  { name: 'examSessionId', label: 'Exam', emptyLabel: 'All exams', lookup: examLookup },
  { name: 'category', label: 'Category', emptyLabel: 'All categories', options: INCIDENT_CATEGORIES },
  { name: 'status', label: 'Status', emptyLabel: 'Any status', options: INCIDENT_STATUSES },
]

export default function IncidentsPage() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const showToast = useToast()
  const [searchParams] = useSearchParams()
  const [fields, setFields] = useState(null) // Set while the form is open.
  const { canManage } = getExamAccess(user)

  return (
    <div className="space-y-6">
      <InvigilationTabs />
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight">Incidents</h2>
          <p className="mt-1 leading-6 text-ink-muted">
            {canManage
              ? 'Problems reported during exams. Open one to record its outcome.'
              : 'Problems reported in the exams you invigilate. A coordinator records the outcome.'}
          </p>
        </div>
        <Button onClick={() => setFields(getReportFields(user))}>
          <Plus className="size-4" aria-hidden="true" />
          Report incident
        </Button>
      </div>
      <RecordList
        caption="Incidents"
        fetchPage={fetchIncidents}
        columns={columns}
        filters={filters}
        emptyText="No incidents have been reported."
      />
      {fields && (
        <FormDialog
          title="Report incident"
          fields={fields}
          initialValues={{ examSessionId: searchParams.get('examSessionId') ?? '' }}
          submitLabel="Report incident"
          onSubmit={async (values) => {
            const incident = await reportIncident(values)
            showToast('Incident reported')
            navigate(getIncidentPath(incident.id))
          }}
          onClose={() => setFields(null)}
        />
      )}
    </div>
  )
}
