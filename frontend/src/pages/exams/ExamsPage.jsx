import { Plus } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import FormDialog from '../../components/form/FormDialog.jsx'
import RecordList from '../../components/records/RecordList.jsx'
import Button from '../../components/ui/Button.jsx'
import { useToast } from '../../components/ui/toastContext.js'
import { useAuth } from '../../features/auth/useAuth.js'
import { createFields, timeZoneNote, toExamBody } from '../../features/exams/examFields.js'
import { getExamColumns, getExamFilters, getUpcomingParams } from '../../features/exams/examList.jsx'
import { getExamAccess, getExamPath } from '../../features/exams/examRules.js'
import { createExam, fetchExams } from '../../features/exams/examService.js'

const columns = getExamColumns(getExamPath)

const scopeText = {
  all: { emptyText: 'No exams are scheduled from today onwards.' },
  invigilated: {
    intro: 'Exams you are assigned to invigilate.',
    emptyText: 'You have no exams to invigilate from today onwards.',
  },
  taught: {
    intro: 'Exams for the courses you teach.',
    emptyText: 'Your courses have no exams from today onwards.',
  },
  enrolled: {
    intro: 'Exams for the courses you are enrolled in.',
    emptyText: 'You have no exams from today onwards.',
  },
}

export default function ExamsPage() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const showToast = useToast()
  const [creating, setCreating] = useState(false)

  const access = getExamAccess(user)
  const { canManage, scope } = access
  const { intro, emptyText } = scopeText[scope]
  const baseParams = useMemo(() => getUpcomingParams(), [])

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight">Exams</h2>
          {intro && <p className="mt-1 leading-6 text-ink-muted">{intro}</p>}
        </div>
        {canManage && (
          <Button onClick={() => setCreating(true)}>
            <Plus className="size-4" aria-hidden="true" />
            Schedule exam
          </Button>
        )}
      </div>
      <RecordList
        caption="Exams"
        fetchPage={fetchExams}
        baseParams={baseParams}
        columns={columns}
        filters={getExamFilters(access)}
        searchLabel="Search by title or course"
        emptyText={emptyText}
      />
      {creating && (
        <FormDialog
          title="Schedule exam"
          description={timeZoneNote}
          fields={createFields}
          submitLabel="Schedule exam"
          onSubmit={async (values) => {
            const exam = await createExam(toExamBody(values))
            showToast('Exam scheduled')
            navigate(getExamPath(exam.id))
          }}
          onClose={() => setCreating(false)}
        />
      )}
    </div>
  )
}
