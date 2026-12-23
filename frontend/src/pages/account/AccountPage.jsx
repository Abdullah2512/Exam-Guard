import { useState } from 'react'
import FormDialog from '../../components/form/FormDialog.jsx'
import DetailList from '../../components/records/DetailList.jsx'
import Button from '../../components/ui/Button.jsx'
import Panel from '../../components/ui/Panel.jsx'
import { useToast } from '../../components/ui/toastContext.js'
import { changePassword, updateOwnName } from '../../features/auth/authService.js'
import { toDisplayUser } from '../../features/auth/displayUser.js'
import { useAuth } from '../../features/auth/useAuth.js'
import { accountFields, PASSWORD_HINT, validatePassword } from '../../features/users/userFields.js'

// The API lets users change their own name, but not their email or roles.
const nameFields = accountFields.filter(({ name }) => name !== 'email')

const passwordFields = [
  {
    name: 'currentPassword',
    label: 'Current password',
    type: 'password',
    required: true,
    inputProps: { autoComplete: 'current-password' },
  },
  {
    name: 'newPassword',
    label: 'New password',
    type: 'password',
    required: true,
    hint: PASSWORD_HINT,
    validate: (value, { currentPassword }) =>
      value === currentPassword
        ? 'Choose a password that differs from the current one.'
        : validatePassword(value),
    inputProps: { autoComplete: 'new-password' },
  },
  {
    name: 'repeatedPassword',
    label: 'Repeat new password',
    type: 'password',
    required: true,
    validate: (value, { newPassword }) =>
      value === newPassword ? undefined : 'The two passwords are not the same.',
    inputProps: { autoComplete: 'new-password' },
  },
]

export default function AccountPage() {
  const { user, retry } = useAuth()
  const showToast = useToast()
  const [dialog, setDialog] = useState(null) // 'name' or 'password'
  const { name, email, role } = toDisplayUser(user)

  const closeDialog = () => setDialog(null)

  return (
    <div className="max-w-3xl space-y-6">
      <h2 className="text-2xl font-semibold tracking-tight">My account</h2>
      <Panel title="Profile">
        <DetailList
          items={[
            ['Name', name],
            ['Email', email],
            ['Roles', role],
          ]}
        />
        <div className="flex flex-wrap items-center gap-x-6 gap-y-3 border-t p-5">
          <Button variant="secondary" onClick={() => setDialog('name')}>
            Edit name
          </Button>
          <p className="text-ink-muted">An administrator can change your email and roles.</p>
        </div>
      </Panel>
      <Panel title="Password">
        <div className="p-5">
          <Button variant="secondary" onClick={() => setDialog('password')}>
            Change password
          </Button>
        </div>
      </Panel>

      {dialog === 'name' && (
        <FormDialog
          title="Edit name"
          fields={nameFields}
          initialValues={user}
          submitLabel="Save name"
          editing
          onSubmit={async (values, changes) => {
            await updateOwnName(changes)
            closeDialog()
            showToast('Name updated')
            retry() // Loads the user again, for the menus that show the name.
          }}
          onClose={closeDialog}
        />
      )}
      {dialog === 'password' && (
        <FormDialog
          title="Change password"
          fields={passwordFields}
          submitLabel="Change password"
          onSubmit={async (values) => {
            await changePassword(values)
            closeDialog()
            showToast('Password changed')
          }}
          onClose={closeDialog}
        />
      )}
    </div>
  )
}
