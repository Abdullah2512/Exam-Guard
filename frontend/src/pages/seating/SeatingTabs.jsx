import RecordTabs from '../../components/records/RecordTabs.jsx'
import { ROOMS_PATH, SEATING_PATH } from '../../features/rooms/roomRules.js'

const tabs = [
  { label: 'Seating plans', path: SEATING_PATH, end: true },
  { label: 'Rooms', path: ROOMS_PATH },
]

export default function SeatingTabs() {
  return <RecordTabs label="Seating" tabs={tabs} />
}
