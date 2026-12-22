import { getKnownRoles, ROLE_LABELS } from './roles.js'

/** Turns the backend user (givenName, familyName, roles[]) into display text. */
export function toDisplayUser(user) {
  const { givenName, familyName, email } = user
  const names = [givenName, familyName].filter(Boolean)

  return {
    name: names.join(' ') || email,
    email,
    // A user can hold several roles.
    role: getKnownRoles(user).map((role) => ROLE_LABELS[role]).join(', ') || 'No role assigned',
    initials: (names.length > 0 ? names : [email])
      .map((name) => name.charAt(0).toUpperCase())
      .join(''),
  }
}
