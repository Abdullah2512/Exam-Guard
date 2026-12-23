import RecordTabs from '../../components/records/RecordTabs.jsx'
import { useAuth } from '../../features/auth/useAuth.js'
import {
  ALL_RESULTS_PATH,
  getResultAccess,
  GRACE_PATH,
  MY_RESULTS_PATH,
  RECHECKING_PATH,
  RESULTS_PATH,
} from '../../features/results/resultRules.js'

export default function ResultsTabs() {
  const { user } = useAuth()
  const { isStaff, isStudent, canOpenExams, canSeeGrace } = getResultAccess(user)
  const tabs = [
    canOpenExams && { label: 'By exam', path: RESULTS_PATH, end: true },
    isStaff && { label: 'All results', path: ALL_RESULTS_PATH },
    isStudent && { label: 'My results', path: MY_RESULTS_PATH },
    canSeeGrace && { label: 'Grace marks', path: GRACE_PATH },
    { label: 'Rechecking', path: RECHECKING_PATH },
  ]
  return <RecordTabs label="Results" tabs={tabs.filter(Boolean)} />
}
