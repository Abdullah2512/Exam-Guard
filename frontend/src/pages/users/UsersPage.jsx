import { Plus, Upload } from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import FormDialog from '../../components/form/FormDialog.jsx'
import RecordList from '../../components/records/RecordList.jsx'
import RecordName from '../../components/records/RecordName.jsx'
import Button from '../../components/ui/Button.jsx'
import { foldLastColumn } from '../../components/ui/foldLastColumn.jsx'
import RecordStatus from '../../components/ui/RecordStatus.jsx'
import { useToast } from '../../components/ui/toastContext.js'
import { toDisplayUser } from '../../features/auth/displayUser.js'
import {
  ACCOUNT_STATUSES,
  createUserFields,
  ROLE_OPTIONS,
  toUserBody,
} from '../../features/users/userFields.js'
import { createUser, fetchUsers } from '../../features/users/userService.js'
import { formatDateTime } from '../../lib/format.js'

const [userColumn, statusColumn] = foldLastColumn(
  {
    key: 'user',
    header: 'User',
    className: 'w-full @2xl:w-auto',
    render: (user) => (
      <RecordName to={`/users/${user.id}`} detail={user.email}>
        {toDisplayUser(user).name}
      </RecordName>
    ),
  },
  {
    key: 'status',
    header: 'Status',
    render: (user) => <RecordStatus status={user.accountStatus} />,
  },
)

const columns = [
  userColumn,
  {
    key: 'roles',
    header: 'Roles',
    className: 'hidden @lg:table-cell',
    render: (user) => toDisplayUser(user).role,
  },
  {
    key: 'lastLogin',
    header: 'Last sign-in',
    className: 'hidden whitespace-nowrap tabular-nums @3xl:table-cell',
    render: (user) => formatDateTime(user.lastLoginAt),
  },
  statusColumn,
]

function toSortParams(value) {
  const [sortBy, sortOrder] = value.split('-')
  return { sortBy, sortOrder }
}

const filters = [
  { name: 'role', label: 'Role', emptyLabel: 'All roles', options: ROLE_OPTIONS },
  { name: 'status', label: 'Status', emptyLabel: 'All statuses', options: ACCOUNT_STATUSES },
  {
    name: 'sort',
    label: 'Sort by',
    emptyLabel: 'Newest first', // The API's default order.
    options: [
      { value: 'createdAt-asc', label: 'Oldest first' },
      { value: 'familyName-asc', label: 'Last name' },
      { value: 'email-asc', label: 'Email' },
      { value: 'lastLoginAt-desc', label: 'Most recent sign-in' },
    ],
    toParams: toSortParams,
  },
]

export default function UsersPage() {
  const [creating, setCreating] = useState(false)
  const navigate = useNavigate()
  const showToast = useToast()

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h2 className="text-2xl font-semibold tracking-tight">Users</h2>
        <div className="flex flex-wrap gap-3">
          <Button variant="secondary" onClick={() => navigate('/users/import')}>
            <Upload className="size-4" aria-hidden="true" />
            Import students
          </Button>
          <Button onClick={() => setCreating(true)}>
            <Plus className="size-4" aria-hidden="true" />
            Create user
          </Button>
        </div>
      </div>
      <RecordList
        caption="Users"
        fetchPage={fetchUsers}
        columns={columns}
        filters={filters}
        searchLabel="Search by name or email"
        emptyText="There are no users yet."
      />
      {creating && (
        <FormDialog
          title="Create user"
          fields={createUserFields}
          initialValues={{ accountStatus: 'active' }}
          submitLabel="Create user"
          onSubmit={async (values) => {
            const user = await createUser(toUserBody(values))
            showToast('User created')
            navigate(`/users/${user.id}`)
          }}
          onClose={() => setCreating(false)}
        />
      )}
    </div>
  )
}
