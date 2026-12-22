import DataTable from '../../components/ui/DataTable.jsx'
import Panel from '../../components/ui/Panel.jsx'

export default function TablePanel({ title, description, columns, rows, emptyText }) {
  return (
    <Panel title={title} description={description}>
      {rows.length > 0 ? (
        <DataTable caption={title} columns={columns} rows={rows} />
      ) : (
        <p className="p-5 text-ink-muted">{emptyText}</p>
      )}
    </Panel>
  )
}
