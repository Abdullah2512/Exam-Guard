/** The line under a form control: its error, or otherwise its hint. */
export default function FieldMessage({ id, error, hint }) {
  if (!error && !hint) return null
  return (
    <p id={id} className={`mt-1.5 ${error ? 'text-danger' : 'text-ink-muted'}`}>
      {error || hint}
    </p>
  )
}
