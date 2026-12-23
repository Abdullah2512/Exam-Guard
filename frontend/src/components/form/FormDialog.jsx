import { useEffect, useRef, useState } from 'react'
import Alert from '../ui/Alert.jsx'
import Button from '../ui/Button.jsx'
import Dialog from '../ui/Dialog.jsx'
import { getEmptyValue, getVisibleFields, validateFields } from './fieldRules.js'
import FormField from './FormField.jsx'

function getInitialValues(fields, initialValues) {
  return Object.fromEntries(
    fields.map((field) => [field.name, initialValues[field.name] ?? getEmptyValue(field)]),
  )
}

const isSame = (a, b) => JSON.stringify(a) === JSON.stringify(b)

/**
 * Dialog form built from field definitions. `onSubmit(values, changes)` must
 * reject with an ApiError on failure; `changes` holds only the edited values.
 * With `editing`, submitting an unchanged form explains instead of saving.
 */
export default function FormDialog({
  title,
  description,
  fields,
  initialValues = {},
  submitLabel,
  editing = false,
  duplicateText,
  onSubmit,
  onClose,
}) {
  const [initial] = useState(() => getInitialValues(fields, initialValues))
  const [values, setValues] = useState(initial)
  const [fieldErrors, setFieldErrors] = useState({})
  const [formErrors, setFormErrors] = useState([])
  const [submitting, setSubmitting] = useState(false)
  const [failedAttempts, setFailedAttempts] = useState(0)
  const formRef = useRef(null)
  // Blocks a second submit that arrives before the disabled button renders.
  const inFlight = useRef(false)

  const visibleFields = getVisibleFields(fields, values)

  useEffect(() => {
    if (failedAttempts > 0) formRef.current.querySelector('[aria-invalid="true"]')?.focus()
  }, [failedAttempts])

  function handleChange(name, value) {
    const resets = fields.find((field) => field.name === name).resets ?? []
    const emptied = fields.filter((field) => resets.includes(field.name))
    const changed = [name, ...resets]
    setValues((current) => ({
      ...current,
      ...Object.fromEntries(emptied.map((field) => [field.name, getEmptyValue(field)])),
      [name]: value,
    }))
    setFieldErrors((current) =>
      Object.fromEntries(Object.entries(current).filter(([key]) => !changed.includes(key))),
    )
  }

  function fail(errors, messages) {
    setFieldErrors(errors)
    setFormErrors(messages)
    setFailedAttempts((count) => count + 1)
  }

  function showApiError(error) {
    const errors = error.fieldErrors ?? {}
    const names = visibleFields.map((field) => field.name)
    // Problems with no matching field still have to be shown somewhere.
    const unmatched = Object.entries(errors)
      .filter(([name]) => !names.includes(name))
      .map(([, message]) => message)
    // The API's generic answer to a duplicate does not say what clashed.
    const isDuplicate = error.code === 'CONFLICT' && duplicateText
    fail(errors, [isDuplicate ? duplicateText : error.message, ...unmatched])
  }

  async function handleSubmit(event) {
    event.preventDefault()
    if (inFlight.current) return

    const errors = validateFields(visibleFields, values)
    if (Object.keys(errors).length > 0) {
      fail(errors, [])
      return
    }

    const submitted = Object.fromEntries(
      visibleFields.map(({ name, type }) => {
        const value = values[name]
        return [name, typeof value === 'string' && type !== 'password' ? value.trim() : value]
      }),
    )
    const changes = Object.fromEntries(
      Object.entries(submitted).filter(([name, value]) => !isSame(value, initial[name])),
    )
    if (editing && Object.keys(changes).length === 0) {
      fail({}, ['Nothing has been changed yet.'])
      return
    }

    inFlight.current = true
    setSubmitting(true)
    setFieldErrors({})
    setFormErrors([])
    try {
      await onSubmit(submitted, changes)
    } catch (error) {
      showApiError(error)
    } finally {
      inFlight.current = false
      setSubmitting(false)
    }
  }

  return (
    <Dialog title={title} description={description} busy={submitting} onClose={onClose}>
      <form ref={formRef} onSubmit={handleSubmit} noValidate className="flex min-h-0 flex-col">
        <div className="space-y-5 overflow-y-auto px-5 py-5 sm:px-6">
          {visibleFields.map((field) => (
            <FormField
              key={field.name}
              field={field}
              values={values}
              error={fieldErrors[field.name]}
              onChange={handleChange}
            />
          ))}
        </div>
        <div className="shrink-0 border-t px-5 py-4 sm:px-6">
          {formErrors.length > 0 && (
            <Alert className="mb-4">
              {formErrors.map((message) => (
                <span key={message} className="block">
                  {message}
                </span>
              ))}
            </Alert>
          )}
          <div className="flex flex-wrap justify-end gap-3">
            <Button variant="secondary" disabled={submitting} onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" loading={submitting}>
              {submitLabel}
            </Button>
          </div>
        </div>
      </form>
    </Dialog>
  )
}
