import { departmentLookup, programLookup } from '../academic/lookups.js'
import { ROLE_LABELS, ROLES } from '../auth/roles.js'

// Rules from backend/utils/validators.js and backend/config/constants.js.
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/
const MAX_PASSWORD_BYTES = 72

export const ACCOUNT_STATUSES = [
  { value: 'active', label: 'Active' },
  { value: 'pending', label: 'Pending' },
  { value: 'inactive', label: 'Inactive' },
  { value: 'locked', label: 'Locked' },
]

export const ROLE_OPTIONS = Object.entries(ROLE_LABELS).map(([value, label]) => ({ value, label }))

export function validateEmail(value) {
  return EMAIL_PATTERN.test(value.trim())
    ? undefined
    : 'Enter a valid email address, such as name@university.edu.'
}

export const PASSWORD_HINT =
  'At least 8 characters with upper and lower case letters, a number and a symbol.'

export function validatePassword(value) {
  if (new TextEncoder().encode(value).length > MAX_PASSWORD_BYTES) return 'Use a shorter password.'
  const isStrong =
    value.length >= 8 &&
    [/[a-z]/, /[A-Z]/, /[0-9]/, /[^A-Za-z0-9]/].every((pattern) => pattern.test(value))
  return isStrong
    ? undefined
    : 'Use at least 8 characters with upper and lower case letters, a number and a symbol.'
}

export const accountFields = [
  { name: 'givenName', label: 'First name', required: true, maxLength: 100 },
  { name: 'familyName', label: 'Last name', required: true, maxLength: 100 },
  {
    name: 'email',
    label: 'Email',
    type: 'email',
    required: true,
    maxLength: 254,
    validate: validateEmail,
    inputProps: { autoComplete: 'off' },
  },
]

// The API reports profile errors under names such as "studentProfile.programId".
export const studentProfileFields = [
  { name: 'studentProfile.studentNumber', label: 'Student number', required: true, maxLength: 64 },
  {
    name: 'studentProfile.programId',
    label: 'Program',
    type: 'record',
    required: true,
    lookup: programLookup,
    emptyText: 'No matching programs. Create one in Academic Management first.',
  },
  { name: 'studentProfile.admittedOn', label: 'Admission date', type: 'date' },
]

export const instructorProfileFields = [
  {
    name: 'instructorProfile.employeeNumber',
    label: 'Employee number',
    required: true,
    maxLength: 64,
  },
  {
    name: 'instructorProfile.departmentId',
    label: 'Department',
    type: 'record',
    required: true,
    lookup: departmentLookup,
    emptyText: 'No matching departments. Create one in Academic Management first.',
  },
]

export function getRolesField(isOwnAccount) {
  return {
    name: 'roles',
    label: 'Roles',
    type: 'checkboxes',
    required: true,
    options: ROLE_OPTIONS.map((option) => ({
      ...option,
      disabled: isOwnAccount && option.value === ROLES.ADMINISTRATOR,
    })),
    hint: isOwnAccount ? 'You cannot remove the administrator role from yourself.' : undefined,
  }
}

export const statusFields = [
  {
    name: 'accountStatus',
    label: 'Account status',
    type: 'select',
    required: true,
    options: ACCOUNT_STATUSES,
    hint: 'Only active accounts can sign in.',
  },
  {
    name: 'reason',
    label: 'Reason',
    type: 'textarea',
    maxLength: 500,
    hint: 'Recorded in the audit log.',
  },
]

/** While creating a user, a profile is optional but cannot be half filled in. */
function asOptionalGroup(fields, role) {
  const isStarted = (values) => fields.some(({ name }) => values[name])
  return fields.map((field, index) => ({
    ...field,
    required: field.required && isStarted,
    visible: ({ roles }) => roles.includes(role),
    hint: index === 0 ? 'Leave the profile fields empty to add them later.' : field.hint,
  }))
}

export const createUserFields = [
  ...accountFields,
  {
    name: 'password',
    label: 'Initial password',
    type: 'password',
    required: true,
    validate: validatePassword,
    hint: PASSWORD_HINT,
    inputProps: { autoComplete: 'new-password' },
  },
  getRolesField(false),
  ...asOptionalGroup(studentProfileFields, ROLES.STUDENT),
  ...asOptionalGroup(instructorProfileFields, ROLES.INSTRUCTOR),
  {
    name: 'accountStatus',
    label: 'Account status',
    type: 'select',
    required: true,
    options: ACCOUNT_STATUSES,
    hint: 'Only active accounts can sign in.',
  },
]

/** Turns "studentProfile.programId" form values into the nested API body. */
export function toUserBody(values) {
  const body = {}
  for (const [name, value] of Object.entries(values)) {
    const [group, key] = name.split('.')
    if (!key) body[name] = value
    else body[group] = { ...body[group], [key]: value || null }
  }
  // Profiles that were left empty are not part of the request.
  if (body.studentProfile && !body.studentProfile.studentNumber) delete body.studentProfile
  if (body.instructorProfile && !body.instructorProfile.employeeNumber) delete body.instructorProfile
  return body
}
