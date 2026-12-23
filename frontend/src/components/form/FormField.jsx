import TextField from '../ui/TextField.jsx'
import CheckboxGroup from './CheckboxGroup.jsx'
import PasswordField from './PasswordField.jsx'
import RecordMultiPicker from './RecordMultiPicker.jsx'
import RecordPicker from './RecordPicker.jsx'
import SelectField from './SelectField.jsx'
import TextAreaField from './TextAreaField.jsx'
import { isRequired } from './fieldRules.js'

const nativeControls = { select: SelectField, textarea: TextAreaField, password: PasswordField }

/** Renders one field definition; see fieldRules.js for its shape. */
export default function FormField({ field, values, error, onChange }) {
  const { name, type = 'text', options } = field
  const hint = typeof field.hint === 'function' ? field.hint(values) : field.hint
  const optional = !isRequired(field, values) && type !== 'select'
  const common = {
    label: optional ? `${field.label} (optional)` : field.label,
    hint,
    error,
    value: values[name],
  }
  const handleChange = (value) => onChange(name, value)

  if (field.control) {
    const CustomControl = field.control
    return <CustomControl {...common} {...field.inputProps} onChange={handleChange} />
  }
  if (type === 'checkboxes') {
    return <CheckboxGroup {...common} name={name} options={options} onChange={handleChange} />
  }
  if (type === 'record' || type === 'records') {
    const Picker = type === 'record' ? RecordPicker : RecordMultiPicker
    const waitingFor = field.waitFor?.(values)
    return (
      <Picker
        {...common}
        hint={waitingFor ?? hint}
        disabled={Boolean(waitingFor)}
        lookup={field.lookup}
        params={field.params?.(values)}
        emptyText={field.emptyText}
        clearable={optional}
        onChange={handleChange}
      />
    )
  }

  const Control = nativeControls[type] ?? TextField
  return (
    <Control
      {...common}
      {...(nativeControls[type] ? {} : { type })}
      {...(options ? { options } : {})}
      {...field.inputProps}
      name={name}
      onChange={(event) => handleChange(event.target.value)}
    />
  )
}
