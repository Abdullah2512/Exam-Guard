import RecordStatus from '../../components/ui/RecordStatus.jsx'

/** "Open" is good news for a course offering, but not for an incident. */
export default function IncidentStatus({ status }) {
  return <RecordStatus status={status} tone={status === 'open' ? 'warning' : undefined} />
}
