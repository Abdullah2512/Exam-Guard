import { UserX } from 'lucide-react'
import EmptyState from '../../components/ui/EmptyState.jsx'
import LoadState from '../../components/ui/LoadState.jsx'
import StatCard from '../../components/ui/StatCard.jsx'
import { getKnownRoles } from '../../features/auth/roles.js'
import { useAuth } from '../../features/auth/useAuth.js'
import { fetchMyDashboard } from '../../features/dashboard/dashboardService.js'
import { useApiData } from '../../hooks/useApiData.js'
import NotificationsPanel from './NotificationsPanel.jsx'
import QuickActions from './QuickActions.jsx'
import { roleDashboards } from './roleDashboards.jsx'

const statColumns = {
  2: 'sm:grid-cols-2',
  3: 'md:grid-cols-3',
  4: 'sm:grid-cols-2 xl:grid-cols-4',
}

function RoleDashboard({ role }) {
  const { data, error, isLoading, reload } = useApiData(fetchMyDashboard)

  // The response names the role it was built for. Following it keeps the page
  // correct if the user's roles changed after they signed in.
  const dashboard = roleDashboards[data?.role] ?? roleDashboards[role]
  const stats = data ? dashboard.getStats(data) : []

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-5">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight">{dashboard.title}</h2>
          <p className="mt-1 leading-6 text-ink-muted">{dashboard.intro}</p>
        </div>
        <QuickActions actions={dashboard.quickActions} />
      </div>

      {isLoading || error ? (
        <div className="border bg-surface">
          <LoadState label="Loading your dashboard" error={error} onRetry={reload} />
        </div>
      ) : (
        <>
          <section aria-label="Statistics" className={`grid gap-4 ${statColumns[stats.length]}`}>
            {stats.map((stat) => (
              <StatCard key={stat.label} {...stat} />
            ))}
          </section>
          <div className="grid items-start gap-6 xl:grid-cols-3">
            <div className="min-w-0 space-y-6 xl:col-span-2">{dashboard.renderPanels(data)}</div>
            <NotificationsPanel unreadCount={data.unreadNotifications} />
          </div>
        </>
      )}
    </div>
  )
}

export default function DashboardPage() {
  const { user } = useAuth()
  const [primaryRole] = getKnownRoles(user)

  // The backend would answer with a student dashboard here, so do not ask.
  if (!primaryRole) {
    return (
      <EmptyState icon={UserX} title="Your account has no role yet" showBackLink={false}>
        <p>
          You are signed in, but nothing is available until an administrator assigns you a role.
          Contact your administrator, then refresh this page.
        </p>
      </EmptyState>
    )
  }

  return <RoleDashboard role={primaryRole} />
}
