import RecordTabs from '../../components/records/RecordTabs.jsx'
import { ACADEMICS_PATH, entities } from '../../features/academic/entities.jsx'

const tabs = entities.map(({ resource, label }) => ({
  label,
  path: `${ACADEMICS_PATH}/${resource}`,
}))

export default function AcademicTabs() {
  return <RecordTabs label="Academic records" tabs={tabs} />
}
