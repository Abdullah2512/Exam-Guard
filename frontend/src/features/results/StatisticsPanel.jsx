import DetailList from '../../components/records/DetailList.jsx'
import Panel from '../../components/ui/Panel.jsx'

/** An exam's figures from GET /results/sessions/:id/statistics. */
export default function StatisticsPanel({ statistics }) {
  const { summary, gradeDistribution, paperMaxMarks, passThresholdPercent } = statistics
  const grades = Object.entries(gradeDistribution).sort(([a], [b]) => a.localeCompare(b))

  return (
    <Panel
      title="Statistics"
      description={`Covers every calculated result, published or not. The pass mark is ${passThresholdPercent}%.`}
    >
      <DetailList
        items={[
          ['Results', summary.totalStudents],
          ['Average', `${summary.meanMarks} / ${paperMaxMarks}`],
          ['Median', `${summary.medianMarks} / ${paperMaxMarks}`],
          ['Lowest to highest', `${summary.minMarks} to ${summary.maxMarks}`],
          ['Passed', `${summary.passCount} (${summary.passRatePercent}%)`],
          ['Grades', grades.map(([grade, count]) => `${grade}: ${count}`).join(', ')],
        ]}
      />
    </Panel>
  )
}
