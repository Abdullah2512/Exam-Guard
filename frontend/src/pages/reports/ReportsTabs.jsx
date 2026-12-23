import RecordTabs from '../../components/records/RecordTabs.jsx'
import { useAuth } from '../../features/auth/useAuth.js'
import { canSeeReport, getReportPath, reports, REPORTS_PATH } from '../../features/reports/reportKinds.jsx'

export default function ReportsTabs() {
  const { user } = useAuth()
  const tabs = [
    { label: 'Exam performance', path: REPORTS_PATH, end: true },
    ...reports
      .filter((report) => canSeeReport(report, user))
      .map(({ key, label }) => ({ label, path: getReportPath(key) })),
  ]
  return <RecordTabs label="Reports" tabs={tabs} />
}
