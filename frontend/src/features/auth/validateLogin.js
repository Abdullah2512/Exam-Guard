// Same rules as the backend's validateLoginBody.
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/

export function validateLogin({ email, password }) {
  const errors = {}
  const trimmedEmail = email.trim()

  if (!trimmedEmail) {
    errors.email = 'Enter your email address.'
  } else if (trimmedEmail.length > 254 || !EMAIL_PATTERN.test(trimmedEmail)) {
    errors.email = 'Enter a valid email address, such as name@university.edu.'
  }
  if (!password) errors.password = 'Enter your password.'

  return errors
}
