import { Eye, EyeOff } from 'lucide-react'
import { useRef, useState } from 'react'
import Alert from '../../components/ui/Alert.jsx'
import Button from '../../components/ui/Button.jsx'
import IconButton from '../../components/ui/IconButton.jsx'
import TextField from '../../components/ui/TextField.jsx'
import { useAuth } from './useAuth.js'
import { validateLogin } from './validateLogin.js'

export default function LoginForm() {
  const { login, notice } = useAuth()
  const [values, setValues] = useState({ email: '', password: '' })
  const [fieldErrors, setFieldErrors] = useState({})
  const [formError, setFormError] = useState(null)
  const [showPassword, setShowPassword] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const formRef = useRef(null)
  // Blocks a second submit that arrives before the disabled button renders.
  const inFlight = useRef(false)

  function handleChange({ target: { name, value } }) {
    setValues((current) => ({ ...current, [name]: value }))
    setFieldErrors((current) => ({ ...current, [name]: undefined }))
  }

  function showFieldErrors(errors) {
    setFieldErrors(errors)
    const firstInvalid = ['email', 'password'].find((name) => errors[name])
    if (firstInvalid) formRef.current?.elements.namedItem(firstInvalid).focus()
  }

  async function handleSubmit(event) {
    event.preventDefault()
    if (inFlight.current) return

    setFormError(null)
    const errors = validateLogin(values)
    showFieldErrors(errors)
    if (Object.keys(errors).length > 0) return

    inFlight.current = true
    setSubmitting(true)
    try {
      // On success GuestRoute redirects, which unmounts this form.
      await login({ email: values.email.trim(), password: values.password })
    } catch (error) {
      setFormError(error.message)
      showFieldErrors(error.fieldErrors ?? {})
    } finally {
      inFlight.current = false
      setSubmitting(false)
    }
  }

  return (
    <form ref={formRef} onSubmit={handleSubmit} noValidate className="space-y-5">
      {formError ? (
        <Alert>{formError}</Alert>
      ) : (
        notice && <Alert tone="info">{notice}</Alert>
      )}

      <TextField
        label="Email"
        name="email"
        type="email"
        autoComplete="username"
        value={values.email}
        onChange={handleChange}
        error={fieldErrors.email}
      />
      <TextField
        label="Password"
        name="password"
        type={showPassword ? 'text' : 'password'}
        autoComplete="current-password"
        value={values.password}
        onChange={handleChange}
        error={fieldErrors.password}
        trailing={
          <IconButton
            icon={showPassword ? EyeOff : Eye}
            label={showPassword ? 'Hide password' : 'Show password'}
            onClick={() => setShowPassword((shown) => !shown)}
            className="text-ink-muted hover:text-ink"
          />
        }
      />

      <Button type="submit" loading={submitting} className="w-full">
        {submitting ? 'Signing in' : 'Sign in'}
      </Button>
    </form>
  )
}
