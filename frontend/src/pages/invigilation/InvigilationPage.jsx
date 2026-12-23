import { useMemo } from 'react'
import RecordList from '../../components/records/RecordList.jsx'
import { useAuth } from '../../features/auth/useAuth.js'
import { getExamColumns, getExamFilters, getUpcomingParams } from '../../features/exams/examList.jsx'
import { getExamAccess } from '../../features/exams/examRules.js'
import { fetchExams } from '../../features/exams/examService.js'
import { getInvigilationPath } from '../../features/invigilation/dutyRules.js'
import InvigilationTabs from './InvigilationTabs.jsx'
import MyDuties from './MyDuties.jsx'

const columns = getExamColumns(getInvigilationPath)

function ExamDuties({ filters }) {
  const baseParams = useMemo(() => getUpcomingParams(), [])

  return (
    <section aria-labelledby="invigilation-heading" className="space-y-6">
      <div>
        <h2 id="invigilation-heading" className="text-2xl font-semibold tracking-tight">
          Exam invigilators
        </h2>
        <p className="mt-1 leading-6 text-ink-muted">
          Open an exam to assign invigilators to its rooms.
        </p>
      </div>
      <RecordList
        caption="Exams"
        fetchPage={fetchExams}
        baseParams={baseParams}
        columns={columns}
        filters={filters}
        searchLabel="Search by title or course"
        emptyText="No exams are scheduled from today onwards."
      />
    </section>
  )
}

export default function InvigilationPage() {
  const { user } = useAuth()
  const access = getExamAccess(user)

  return (
    <div className="space-y-10">
      <InvigilationTabs />
      {access.isInvigilator && <MyDuties />}
      {access.canManage && <ExamDuties filters={getExamFilters(access)} />}
    </div>
  )
}
