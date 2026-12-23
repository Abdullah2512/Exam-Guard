import { useCallback, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import FormDialog from '../../components/form/FormDialog.jsx'
import DetailHeader from '../../components/records/DetailHeader.jsx'
import DetailList from '../../components/records/DetailList.jsx'
import Button from '../../components/ui/Button.jsx'
import ConfirmDialog from '../../components/ui/ConfirmDialog.jsx'
import LoadState from '../../components/ui/LoadState.jsx'
import Panel from '../../components/ui/Panel.jsx'
import { useToast } from '../../components/ui/toastContext.js'
import { endRecord, fetchRecord, updateRecord } from '../../features/academic/academicService.js'
import { ACADEMICS_PATH } from '../../features/academic/entities.jsx'
import RelatedPanels from '../../features/academic/RelatedPanels.jsx'
import { useApiData } from '../../hooks/useApiData.js'

const keep = (values) => values

export default function AcademicDetailPage({ entity, canManage }) {
  const { resource, label, noun, end, toForm = keep, fromForm = keep } = entity
  const { recordId } = useParams()
  const navigate = useNavigate()
  const showToast = useToast()
  const [dialog, setDialog] = useState(null)

  const fetchThis = useCallback(() => fetchRecord(resource, recordId), [resource, recordId])
  const { data: record, error, reload } = useApiData(fetchThis)

  const listPath = canManage ? `${ACADEMICS_PATH}/${resource}` : ACADEMICS_PATH
  const closeDialog = () => setDialog(null)

  function finish(action) {
    closeDialog()
    showToast(`${noun.charAt(0).toUpperCase()}${noun.slice(1)} ${action}`)
  }

  if (!record || error) {
    return (
      <div className="border bg-surface">
        <LoadState label={`Loading ${noun}`} error={error} onRetry={reload} />
        {error && (
          <div className="px-5 pb-5">
            <Button variant="secondary" onClick={() => navigate(listPath)}>
              Back to {canManage ? label.toLowerCase() : 'my courses'}
            </Button>
          </div>
        )}
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <DetailHeader
        backTo={listPath}
        backLabel={canManage ? label : 'My Courses'}
        title={entity.getTitle(record)}
        subtitle={entity.getSubtitle(record)}
        status={record.status}
      >
        {canManage && (
          <>
            <Button onClick={() => setDialog('edit')}>Edit {noun}</Button>
            {end.isAvailable(record) && (
              <Button variant="secondary" onClick={() => setDialog('end')}>
                {end.label}
              </Button>
            )}
          </>
        )}
      </DetailHeader>

      <Panel title="Details">
        <DetailList items={entity.getDetails(record)} />
      </Panel>
      <RelatedPanels resource={resource} record={record} canManage={canManage} />

      {dialog === 'edit' && (
        <FormDialog
          title={`Edit ${noun}`}
          description={entity.editFields && 'Only the status can be changed after creation.'}
          fields={entity.editFields ?? entity.fields}
          initialValues={toForm(record)}
          submitLabel="Save changes"
          duplicateText={entity.duplicateText}
          editing
          onSubmit={async (values, changes) => {
            await updateRecord(resource, recordId, fromForm(changes))
            finish('updated')
            reload()
          }}
          onClose={closeDialog}
        />
      )}
      {dialog === 'end' && (
        <ConfirmDialog
          title={`${end.label}: ${entity.getTitle(record)}?`}
          confirmLabel={end.label}
          onConfirm={async () => {
            await endRecord(resource, recordId)
            finish(end.done)
            if (end.isRemoval) navigate(listPath, { replace: true })
            else reload()
          }}
          onClose={closeDialog}
        >
          <p>{end.body}</p>
        </ConfirmDialog>
      )}
    </div>
  )
}
