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
import { endRecord } from '../../features/academic/academicService.js'
import { toDisplayUser } from '../../features/auth/displayUser.js'
import { ROLES } from '../../features/auth/roles.js'
import { useAuth } from '../../features/auth/useAuth.js'
import {
  accountFields,
  getRolesField,
  instructorProfileFields,
  statusFields,
  studentProfileFields,
  toUserBody,
} from '../../features/users/userFields.js'
import {
  fetchUser,
  replaceUserRoles,
  updateUser,
  updateUserStatus,
} from '../../features/users/userService.js'
import { useApiData } from '../../hooks/useApiData.js'
import { formatCalendarDate, formatDateTime, toDateInputValue } from '../../lib/format.js'

const profileTypes = [
  {
    key: 'studentProfile',
    resource: 'student-profiles',
    role: ROLES.STUDENT,
    noun: 'student profile',
    purpose: 'Needed before the student can be enrolled in courses.',
    fields: studentProfileFields,
    toForm: (profile) => ({
      'studentProfile.studentNumber': profile.studentNumber,
      'studentProfile.programId': profile.programId,
      'studentProfile.admittedOn': toDateInputValue(profile.admittedOn),
    }),
    getDetails: (profile) => [
      ['Student number', profile.studentNumber],
      ['Program', `${profile.programName} (${profile.programCode})`],
      ['Admitted', formatCalendarDate(profile.admittedOn)],
    ],
  },
  {
    key: 'instructorProfile',
    resource: 'instructor-profiles',
    role: ROLES.INSTRUCTOR,
    noun: 'instructor profile',
    purpose: 'Needed before the instructor can be assigned to course offerings.',
    fields: instructorProfileFields,
    toForm: (profile) => ({
      'instructorProfile.employeeNumber': profile.employeeNumber,
      'instructorProfile.departmentId': profile.departmentId,
    }),
    getDetails: (profile) => [
      ['Employee number', profile.employeeNumber],
      ['Department', `${profile.departmentName} (${profile.departmentCode})`],
    ],
  },
]

function ProfilePanel({ type, user, onSaved }) {
  const { key, resource, role, noun, purpose, fields, toForm, getDetails } = type
  const [dialog, setDialog] = useState(null)
  const profile = user[key]
  // The API accepts profile changes only while the user holds the matching role.
  const canEdit = user.roles.includes(role)

  if (!profile && !canEdit) return null

  const title = noun.charAt(0).toUpperCase() + noun.slice(1)
  const closeDialog = () => setDialog(null)
  const formLabel = profile ? `Edit ${noun}` : `Add ${noun}`

  return (
    <Panel title={title} description={purpose}>
      {profile ? (
        <DetailList items={getDetails(profile)} />
      ) : (
        <p className="p-5 text-ink-muted">This user has no {noun} yet.</p>
      )}
      <div className="flex flex-wrap gap-3 border-t p-5">
        {canEdit && (
          <Button variant="secondary" onClick={() => setDialog('edit')}>
            {formLabel}
          </Button>
        )}
        {profile && (
          <Button variant="secondary" onClick={() => setDialog('remove')}>
            Remove {noun}
          </Button>
        )}
      </div>

      {dialog === 'edit' && (
        <FormDialog
          title={formLabel}
          fields={fields}
          initialValues={profile ? toForm(profile) : {}}
          submitLabel={profile ? 'Save changes' : formLabel}
          editing={Boolean(profile)}
          onSubmit={async (values) => {
            // The API replaces the profile as a whole, so send every field.
            await updateUser(user.id, toUserBody(values))
            closeDialog()
            onSaved(`${title} saved`)
          }}
          onClose={closeDialog}
        />
      )}
      {dialog === 'remove' && (
        <ConfirmDialog
          title={`Remove ${noun}?`}
          confirmLabel={`Remove ${noun}`}
          onConfirm={async () => {
            await endRecord(resource, user.id)
            closeDialog()
            onSaved(`${title} removed`)
          }}
          onClose={closeDialog}
        >
          <p>
            The account and its roles are kept. This is refused if other academic records depend on
            the profile.
          </p>
        </ConfirmDialog>
      )}
    </Panel>
  )
}

export default function UserDetailPage() {
  const { userId } = useParams()
  const { user: currentUser, retry: reloadSession } = useAuth()
  const navigate = useNavigate()
  const showToast = useToast()
  const [dialog, setDialog] = useState(null)

  const fetchThis = useCallback(() => fetchUser(userId), [userId])
  const { data: user, error, reload } = useApiData(fetchThis)

  const isOwnAccount = userId === currentUser.id
  const closeDialog = () => setDialog(null)

  function handleSaved(message) {
    closeDialog()
    showToast(message)
    // Your own name and roles also appear in the sidebar and menus.
    if (isOwnAccount) reloadSession()
    else reload()
  }

  if (!user || error) {
    return (
      <div className="border bg-surface">
        <LoadState label="Loading user" error={error} onRetry={reload} />
        {error && (
          <div className="px-5 pb-5">
            <Button variant="secondary" onClick={() => navigate('/users')}>
              Back to users
            </Button>
          </div>
        )}
      </div>
    )
  }

  const { name, role } = toDisplayUser(user)

  return (
    <div className="space-y-6">
      <DetailHeader
        backTo="/users"
        backLabel="Users"
        title={isOwnAccount ? `${name} (you)` : name}
        subtitle={user.email}
        status={user.accountStatus}
      >
        <Button onClick={() => setDialog('account')}>Edit details</Button>
        <Button variant="secondary" onClick={() => setDialog('roles')}>
          Change roles
        </Button>
        {/* The API refuses to deactivate or lock your own account. */}
        {!isOwnAccount && (
          <Button variant="secondary" onClick={() => setDialog('status')}>
            Change status
          </Button>
        )}
      </DetailHeader>

      <Panel title="Account">
        <DetailList
          items={[
            ['Name', name],
            ['Email', user.email],
            ['Roles', role],
            ['Last sign-in', formatDateTime(user.lastLoginAt)],
            ['Created', formatDateTime(user.createdAt)],
            ['Last updated', formatDateTime(user.updatedAt)],
          ]}
        />
      </Panel>
      {profileTypes.map((type) => (
        <ProfilePanel key={type.key} type={type} user={user} onSaved={handleSaved} />
      ))}

      {dialog === 'account' && (
        <FormDialog
          title="Edit details"
          fields={accountFields}
          initialValues={user}
          submitLabel="Save changes"
          editing
          onSubmit={async (values, changes) => {
            await updateUser(userId, changes)
            handleSaved('Details saved')
          }}
          onClose={closeDialog}
        />
      )}
      {dialog === 'roles' && (
        <FormDialog
          title="Change roles"
          description="Roles decide which modules the user can open and what the server allows."
          fields={[getRolesField(isOwnAccount)]}
          initialValues={{ roles: user.roles }}
          submitLabel="Save roles"
          editing
          onSubmit={async ({ roles }) => {
            await replaceUserRoles(userId, roles)
            handleSaved('Roles saved')
          }}
          onClose={closeDialog}
        />
      )}
      {dialog === 'status' && (
        <FormDialog
          title="Change status"
          description={`${name}, ${user.email}`}
          fields={statusFields}
          initialValues={{ accountStatus: user.accountStatus }}
          submitLabel="Save status"
          editing
          onSubmit={async (values) => {
            await updateUserStatus(userId, values)
            handleSaved('Status saved')
          }}
          onClose={closeDialog}
        />
      )}
    </div>
  )
}
