import RecordTabs from '../../components/records/RecordTabs.jsx'
import { INCIDENTS_PATH } from '../../features/incidents/incidentRules.js'
import { INVIGILATION_PATH } from '../../features/invigilation/dutyRules.js'

const tabs = [
  { label: 'Duties', path: INVIGILATION_PATH, end: true },
  { label: 'Incidents', path: INCIDENTS_PATH },
]

export default function InvigilationTabs() {
  return <RecordTabs label="Invigilation" tabs={tabs} />
}
