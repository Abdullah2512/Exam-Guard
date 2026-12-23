import { Plus } from 'lucide-react'
import { useState } from 'react'
import FormDialog from '../../components/form/FormDialog.jsx'
import Button from '../../components/ui/Button.jsx'
import ConfirmDialog from '../../components/ui/ConfirmDialog.jsx'
import DataTable from '../../components/ui/DataTable.jsx'
import LoadState from '../../components/ui/LoadState.jsx'
import Panel from '../../components/ui/Panel.jsx'
import { useToast } from '../../components/ui/toastContext.js'
import { useApiData } from '../../hooks/useApiData.js'

/**
 * Records attached to another record, such as a program's courses. Omit `add`
 * and `remove` for a read-only list. `fetchRows` must be a stable function.
 *
 * add: { label, fields, submit(values), done }
 * remove: { label, getName(row), body, submit(row), done }
 */
export default function LinkedRecords({
  title,
  description,
  fetchRows,
  columns,
  emptyText,
  add,
  remove,
}) {
  const { data, error, isLoading, reload } = useApiData(fetchRows)
  const [adding, setAdding] = useState(false)
  const [removing, setRemoving] = useState(null)
  const showToast = useToast()

  function finish(message) {
    setAdding(false)
    setRemoving(null)
    showToast(message)
    reload()
  }

  const removeColumn = remove && {
    key: 'remove',
    header: <span className="sr-only">Actions</span>,
    className: 'text-right',
    render: (row) => (
      <button
        type="button"
        onClick={() => setRemoving(row)}
        aria-label={`${remove.label} ${remove.getName(row)}`}
        className="font-medium text-danger hover:underline"
      >
        {remove.label}
      </button>
    ),
  }

  return (
    <Panel title={title} description={description}>
      {!data || error ? (
        <LoadState label="Loading" error={error} onRetry={reload} />
      ) : data.length > 0 ? (
        <div className={isLoading ? 'opacity-60' : ''}>
          <DataTable
            caption={title}
            columns={remove ? [...columns, removeColumn] : columns}
            rows={data}
          />
        </div>
      ) : (
        <p className="p-5 text-ink-muted">{emptyText}</p>
      )}
      {add && (
        <div className="border-t p-5">
          <Button variant="secondary" onClick={() => setAdding(true)}>
            <Plus className="size-4" aria-hidden="true" />
            {add.label}
          </Button>
        </div>
      )}

      {adding && (
        <FormDialog
          title={add.label}
          fields={add.fields}
          submitLabel={add.label}
          onSubmit={async (values) => {
            await add.submit(values)
            finish(add.done)
          }}
          onClose={() => setAdding(false)}
        />
      )}
      {removing && (
        <ConfirmDialog
          title={`${remove.label} ${remove.getName(removing)}?`}
          confirmLabel={remove.label}
          onConfirm={async () => {
            await remove.submit(removing)
            finish(remove.done)
          }}
          onClose={() => setRemoving(null)}
        >
          <p>{remove.body}</p>
        </ConfirmDialog>
      )}
    </Panel>
  )
}
