import { Link } from 'react-router-dom'

/** Main table cell: the record's name, linked to its page, over a second line. */
export default function RecordName({ to, detail, children }) {
  return (
    <>
      {to ? (
        <Link to={to} className="font-medium wrap-anywhere text-teal hover:underline">
          {children}
        </Link>
      ) : (
        <p className="font-medium wrap-anywhere">{children}</p>
      )}
      {detail && <p className="mt-0.5 text-xs wrap-anywhere text-ink-muted">{detail}</p>}
    </>
  )
}
