import { useCallback, useMemo } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import RecordPicker from '../../components/form/RecordPicker.jsx'
import LoadState from '../../components/ui/LoadState.jsx'
import { useAuth } from '../../features/auth/useAuth.js'
import ChartPanel from '../../features/reports/ChartPanel.jsx'
import { createExamLookup, fetchExamStatistics } from '../../features/reports/reportService.js'
import { getGradebookPath } from '../../features/results/resultRules.js'
import StatisticsPanel from '../../features/results/StatisticsPanel.jsx'
import { useApiData } from '../../hooks/useApiData.js'
import { formatCode } from '../../lib/format.js'
import ReportsTabs from './ReportsTabs.jsx'

function ExamCharts({ statistics }) {
  const { summary, grades, questionAnalysis, cloAttainment, topicAttainment } = statistics

  return (
    <>
      <StatisticsPanel statistics={statistics} />
      <div className="grid items-start gap-6 xl:grid-cols-2">
        <div className="space-y-6">
          <ChartPanel
            title="Pass and fail"
            description="Number of students"
            items={[
              { label: 'Passed', value: summary.passCount },
              { label: 'Failed', value: summary.failCount },
            ]}
          />
          <ChartPanel title="Grades" description="Number of students with each grade" items={grades} />
        </div>
        <div className="space-y-6">
          <ChartPanel
            title="Questions"
            description="Average mark as a percentage of the question’s maximum"
            max={100}
            unit="%"
            emptyText="No questions have been marked."
            items={questionAnalysis
              .filter(({ gradedCount }) => gradedCount > 0)
              .map((question) => ({
                label: `Question ${question.displayOrder}`,
                detail: `${formatCode(question.difficulty)}, average ${question.averageMarks} of ${question.maxMarks}, ${question.gradedCount} marked`,
                value: question.averagePercent,
              }))}
          />
          <ChartPanel
            title="Topics"
            description="Marks earned as a percentage of those available"
            max={100}
            unit="%"
            emptyText="None of this exam’s marked questions are linked to a topic."
            items={topicAttainment.map((topic) => ({
              label: topic.name,
              detail: `${topic.gradedResponses} marked answers`,
              value: topic.attainmentPercent,
            }))}
          />
          <ChartPanel
            title="Learning outcomes"
            description="Marks earned as a percentage of those available"
            max={100}
            unit="%"
            emptyText="None of this exam’s marked questions are linked to a learning outcome."
            items={cloAttainment.map((outcome) => ({
              label: outcome.outcomeCode,
              detail: `${outcome.description}, ${outcome.gradedResponses} marked answers`,
              value: outcome.attainmentPercent,
            }))}
          />
        </div>
      </div>
    </>
  )
}

function ExamPerformance({ examId }) {
  const fetchThis = useCallback(() => fetchExamStatistics(examId), [examId])
  const { data, error, isLoading, reload } = useApiData(fetchThis)

  if (isLoading || error) {
    return (
      <div className="border bg-surface">
        <LoadState label="Loading statistics" error={error} onRetry={reload} />
      </div>
    )
  }

  return (
    <>
      {data.summary.totalStudents > 0 ? (
        <ExamCharts statistics={data} />
      ) : (
        <p className="border bg-surface p-5 text-ink-muted">
          No results have been calculated for this exam yet, so there is nothing to show.
        </p>
      )}
      <Link to={getGradebookPath(examId)} className="inline-block text-teal hover:underline">
        Open marks and results
      </Link>
    </>
  )
}

export default function ExamPerformancePage() {
  const { user } = useAuth()
  const [searchParams, setSearchParams] = useSearchParams()
  const examId = searchParams.get('exam') ?? ''
  const { lookup, listsEveryExam } = useMemo(() => createExamLookup(user), [user])

  return (
    <div className="space-y-6">
      <ReportsTabs />
      <div>
        <h2 className="text-2xl font-semibold tracking-tight">Exam performance</h2>
        <p className="mt-1 leading-6 text-ink-muted">
          Marks, grades, questions and learning outcomes of one exam.
        </p>
      </div>
      <div className="max-w-xl">
        <RecordPicker
          label="Exam"
          lookup={lookup}
          value={examId}
          floating
          clearable
          hint={listsEveryExam ? undefined : 'Lists the exams that have calculated results.'}
          onChange={(id) => setSearchParams(id ? { exam: id } : {}, { replace: true })}
        />
      </div>
      {examId ? (
        <ExamPerformance key={examId} examId={examId} />
      ) : (
        <p className="border bg-surface p-5 text-ink-muted">Choose an exam to see its statistics.</p>
      )}
    </div>
  )
}
