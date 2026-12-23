import { Plus } from 'lucide-react'
import { useCallback, useMemo, useState } from 'react'
import FormDialog from '../../components/form/FormDialog.jsx'
import RecordList from '../../components/records/RecordList.jsx'
import RecordName from '../../components/records/RecordName.jsx'
import Button from '../../components/ui/Button.jsx'
import ConfirmDialog from '../../components/ui/ConfirmDialog.jsx'
import { foldLastColumn } from '../../components/ui/foldLastColumn.jsx'
import { useToast } from '../../components/ui/toastContext.js'
import { useAuth } from '../../features/auth/useAuth.js'
import { getCourseField, getFilterCourseLookup } from '../../features/question-bank/lookups.js'
import {
  createCatalogItem,
  deleteCatalogItem,
  fetchCatalog,
  updateCatalogItem,
} from '../../features/question-bank/questionBankService.js'
import { getQuestionBankAccess } from '../../features/question-bank/questionRules.js'
import QuestionBankTabs from './QuestionBankTabs.jsx'

function getColumns({ label, getName, getDetail }, openDialog) {
  const mainColumn = {
    key: 'main',
    header: label,
    className: 'w-full',
    render: (item) => <RecordName detail={getDetail(item)}>{getName(item)}</RecordName>,
  }
  const courseColumn = {
    key: 'course',
    header: 'Course',
    className: 'whitespace-nowrap',
    render: (item) => <span title={item.courseTitle}>{item.courseCode}</span>,
  }
  if (!openDialog) return foldLastColumn(mainColumn, courseColumn)

  const renderAction = (item, type, text, color) => (
    <button
      type="button"
      onClick={() => openDialog({ type, item })}
      aria-label={`${text} ${getName(item)}`}
      className={`font-medium hover:underline ${color}`}
    >
      {text}
    </button>
  )
  return [
    ...foldLastColumn(mainColumn, courseColumn),
    {
      key: 'actions',
      header: <span className="sr-only">Actions</span>,
      render: (item) => (
        <div className="flex flex-col items-end gap-x-5 gap-y-3 @md:flex-row">
          {renderAction(item, 'edit', 'Edit', 'text-teal')}
          {renderAction(item, 'delete', 'Delete', 'text-danger')}
        </div>
      ),
    },
  ]
}

/** Topics or learning outcomes; see catalogs.js. */
export default function CatalogPage({ catalog }) {
  const { resource, label, noun, fields, getName } = catalog
  const { user } = useAuth()
  const showToast = useToast()
  const [dialog, setDialog] = useState(null)
  // Used as the list's key, so that a change loads it again.
  const [version, setVersion] = useState(0)

  const { canAuthor, seesEveryQuestion, seesUntaughtCourses } = getQuestionBankAccess(user)
  const fetchPage = useCallback((params) => fetchCatalog(resource, params), [resource])
  const columns = useMemo(() => getColumns(catalog, canAuthor && setDialog), [catalog, canAuthor])
  const filters = useMemo(
    () => [
      {
        name: 'courseId',
        label: 'Course',
        emptyLabel: 'All courses',
        lookup: getFilterCourseLookup(seesEveryQuestion),
      },
    ],
    [seesEveryQuestion],
  )

  const closeDialog = () => setDialog(null)

  function finish(action) {
    closeDialog()
    setVersion((current) => current + 1)
    showToast(`${noun.charAt(0).toUpperCase()}${noun.slice(1)} ${action}`)
  }

  return (
    <div className="space-y-6">
      <QuestionBankTabs />
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight">{label}</h2>
          {seesUntaughtCourses && (
            <p className="mt-1 leading-6 text-ink-muted">
              You can only add, edit or delete these for courses you teach.
            </p>
          )}
        </div>
        {canAuthor && (
          <Button onClick={() => setDialog({ type: 'create' })}>
            <Plus className="size-4" aria-hidden="true" />
            Create {noun}
          </Button>
        )}
      </div>
      <RecordList
        key={version}
        caption={label}
        fetchPage={fetchPage}
        columns={columns}
        filters={filters}
        searchLabel={catalog.searchLabel}
        emptyText={`There are no ${label.toLowerCase()} yet.`}
      />

      {dialog?.type === 'create' && (
        <FormDialog
          title={`Create ${noun}`}
          fields={[getCourseField(user), ...fields]}
          submitLabel={`Create ${noun}`}
          duplicateText={catalog.duplicateText}
          onSubmit={async (values) => {
            await createCatalogItem(resource, values)
            finish('created')
          }}
          onClose={closeDialog}
        />
      )}
      {dialog?.type === 'edit' && (
        <FormDialog
          title={`Edit ${noun}`}
          description={`${dialog.item.courseCode} ${dialog.item.courseTitle}`}
          fields={fields}
          initialValues={dialog.item}
          submitLabel="Save changes"
          duplicateText={catalog.duplicateText}
          editing
          onSubmit={async (values, changes) => {
            await updateCatalogItem(resource, dialog.item.id, changes)
            finish('updated')
          }}
          onClose={closeDialog}
        />
      )}
      {dialog?.type === 'delete' && (
        <ConfirmDialog
          title={`Delete ${getName(dialog.item)}?`}
          confirmLabel={`Delete ${noun}`}
          onConfirm={async () => {
            await deleteCatalogItem(resource, dialog.item.id)
            finish('deleted')
          }}
          onClose={closeDialog}
        >
          <p>This cannot be undone. It is refused while any question is tagged with this {noun}.</p>
        </ConfirmDialog>
      )}
    </div>
  )
}
