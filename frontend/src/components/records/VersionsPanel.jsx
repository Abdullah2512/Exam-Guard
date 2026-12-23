import { Link } from 'react-router-dom'
import { formatDateTime } from '../../lib/format.js'
import DataTable from '../ui/DataTable.jsx'
import Panel from '../ui/Panel.jsx'
import RecordStatus from '../ui/RecordStatus.jsx'

const getVersionColumns = (shownId) => [
  {
    key: 'version',
    header: 'Version',
    className: 'w-full',
    render: ({ id, versionNumber }) =>
      id === shownId ? (
        <span className="font-medium">Version {versionNumber} (shown above)</span>
      ) : (
        <Link
          to={`?version=${versionNumber}`}
          className="font-medium text-teal hover:underline"
        >
          Version {versionNumber}
        </Link>
      ),
  },
  {
    key: 'created',
    header: 'Created',
    className: 'hidden whitespace-nowrap @md:table-cell',
    render: ({ createdAt }) => formatDateTime(createdAt),
  },
  { key: 'status', header: 'Status', render: ({ status }) => <RecordStatus status={status} /> },
]

/** Links to a record's versions; the page reads the choice from `?version=`. */
export default function VersionsPanel({ versions, shownId }) {
  return (
    <Panel title="All versions">
      <DataTable caption="All versions" columns={getVersionColumns(shownId)} rows={versions} />
    </Panel>
  )
}
