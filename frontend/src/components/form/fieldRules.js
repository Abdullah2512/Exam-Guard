/**
 * Field definition used by FormDialog:
 * { name, label, type?, hint?: text | (values) => text,
 *   required?: boolean | (values) => boolean,
 *   requiredText?, maxLength?, validate?(value, values) -> message, visible?(values),
 *   resets?: names cleared when this field changes, inputProps? }
 * type: text (default), email, number, date, time, password, textarea,
 *   select and checkboxes ({ options }), or record and records ({ lookup,
 *   params?(values), waitFor?(values) -> message, emptyText? }), where records
 *   holds a list of { id, label }. A field with its own `control` component
 *   also sets `emptyValue`.
 * `name` matches the API's field name, so its validation errors find the field.
 */
export function isRequired(field, values) {
  return typeof field.required === 'function' ? field.required(values) : Boolean(field.required)
}

export function getEmptyValue({ type, emptyValue }) {
  return emptyValue ?? (type === 'checkboxes' || type === 'records' ? [] : '')
}

export function getVisibleFields(fields, values) {
  return fields.filter((field) => !field.visible || field.visible(values))
}

function isEmpty(value) {
  return Array.isArray(value) ? value.length === 0 : String(value).trim() === ''
}

function getFieldError(field, values) {
  const { label, type, maxLength, requiredText, validate } = field
  const value = values[field.name]

  if (isEmpty(value)) {
    if (!isRequired(field, values)) return undefined
    if (type === 'checkboxes') return 'Select at least one.'
    return requiredText ?? `${label} is required.`
  }
  if (maxLength && value.trim().length > maxLength) return `Use ${maxLength} characters or fewer.`
  return validate?.(value, values)
}

/** Returns { [field name]: message } for the fields that are not valid. */
export function validateFields(fields, values) {
  return Object.fromEntries(
    fields
      .map((field) => [field.name, getFieldError(field, values)])
      .filter(([, message]) => message),
  )
}
