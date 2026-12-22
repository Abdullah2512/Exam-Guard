const ROLE_LABELS = {
  administrator: 'Administrator',
  exam_coordinator: 'Exam Coordinator',
  instructor: 'Instructor',
  moderator: 'Moderator',
  invigilator: 'Invigilator',
  student: 'Student',
}

/** Turns the backend user (givenName, familyName, roles[]) into display text. */
export function toDisplayUser({ givenName, familyName, email, roles }) {
  const names = [givenName, familyName].filter(Boolean)

  return {
    name: names.join(' ') || email,
    email,
    // A user can hold several roles.
    role: roles.map((role) => ROLE_LABELS[role] ?? role).join(', ') || 'No role assigned',
    initials: (names.length > 0 ? names : [email])
      .map((name) => name.charAt(0).toUpperCase())
      .join(''),
  }
}
