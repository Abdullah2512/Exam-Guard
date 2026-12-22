import { Info } from 'lucide-react'
import StatCard from '../../components/ui/StatCard.jsx'
import { pendingTasks, recentActivity, statistics, upcomingExams } from './demoData.js'
import PendingTasks from './PendingTasks.jsx'
import RecentActivity from './RecentActivity.jsx'
import UpcomingExams from './UpcomingExams.jsx'

export default function DashboardPage() {
  return (
    <div className="space-y-6">
      <p className="flex items-start gap-2.5 bg-teal-light px-4 py-3">
        <Info className="mt-0.5 size-4 shrink-0 text-teal" aria-hidden="true" />
        <span>
          <strong className="font-semibold">Demo data.</strong> The figures and records on this
          page are examples, not live university data.
        </span>
      </p>

      <section aria-label="Statistics" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {statistics.map((statistic) => (
          <StatCard key={statistic.label} {...statistic} />
        ))}
      </section>

      <div className="grid gap-6 xl:grid-cols-3">
        <UpcomingExams exams={upcomingExams} className="xl:col-span-2" />
        <PendingTasks tasks={pendingTasks} />
      </div>

      <RecentActivity activity={recentActivity} />
    </div>
  )
}
