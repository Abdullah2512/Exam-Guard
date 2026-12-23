import { Plus } from 'lucide-react'
import { useCallback, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import FormDialog from '../../components/form/FormDialog.jsx'
import RecordList from '../../components/records/RecordList.jsx'
import Button from '../../components/ui/Button.jsx'
import { useToast } from '../../components/ui/toastContext.js'
import { createRecord, fetchRecords } from '../../features/academic/academicService.js'
import { getRecordPath } from '../../features/academic/entities.jsx'
import AcademicTabs from './AcademicTabs.jsx'

const capitalize = (text) => text.charAt(0).toUpperCase() + text.slice(1)

export default function AcademicListPage({ entity }) {
  const { resource, label, noun, fromForm = (values) => values } = entity
  const [creating, setCreating] = useState(false)
  const navigate = useNavigate()
  const showToast = useToast()

  const fetchPage = useCallback((params) => fetchRecords(resource, params), [resource])

  return (
    <div className="space-y-6">
      <AcademicTabs />
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h2 className="text-2xl font-semibold tracking-tight">{label}</h2>
        <Button onClick={() => setCreating(true)}>
          <Plus className="size-4" aria-hidden="true" />
          Create {noun}
        </Button>
      </div>
      <RecordList
        caption={label}
        fetchPage={fetchPage}
        baseParams={entity.baseParams}
        columns={entity.columns}
        filters={entity.filters}
        searchLabel={entity.searchLabel}
        emptyText={`There are no ${label.toLowerCase()} yet.`}
      />
      {creating && (
        <FormDialog
          title={`Create ${noun}`}
          fields={entity.fields}
          initialValues={entity.defaults}
          submitLabel={`Create ${noun}`}
          duplicateText={entity.duplicateText}
          onSubmit={async (values) => {
            const record = await createRecord(resource, fromForm(values))
            showToast(`${capitalize(noun)} created`)
            navigate(getRecordPath(resource, record.id))
          }}
          onClose={() => setCreating(false)}
        />
      )}
    </div>
  )
}
