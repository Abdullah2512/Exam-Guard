import DataTable from '../../components/ui/DataTable.jsx'
import Panel from '../../components/ui/Panel.jsx'

const columns = [
  {
    key: 'activity',
    header: 'Activity',
    className: 'w-full',
    render: (entry) => (
      <>
        <p className="font-medium">{entry.description}</p>
        <p className="mt-0.5 text-xs text-ink-muted @2xl:hidden">{entry.actor}</p>
      </>
    ),
  },
  {
    key: 'actor',
    header: 'By',
    className: 'hidden whitespace-nowrap @2xl:table-cell',
    render: (entry) => entry.actor,
  },
  {
    key: 'area',
    header: 'Module',
    className: 'hidden whitespace-nowrap @xl:table-cell',
    render: (entry) => entry.area,
  },
  {
    key: 'time',
    header: 'Time',
    className: 'whitespace-nowrap text-ink-muted',
    render: (entry) => entry.time,
  },
]

export default function RecentActivity({ activity }) {
  return (
    <Panel title="Recent Activity" description="Latest changes across all modules">
      <DataTable caption="Recent activity" columns={columns} rows={activity} />
    </Panel>
  )
}
