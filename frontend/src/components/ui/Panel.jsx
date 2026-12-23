import { useId } from 'react'

/** Bordered surface with a heading. Children can use container queries. */
export default function Panel({ title, description, className = '', children }) {
  const headingId = useId()

  return (
    <section
      aria-labelledby={headingId}
      className={`@container min-w-0 border bg-surface ${className}`}
    >
      <header className="border-b px-5 py-4">
        <h2 id={headingId} className="text-base font-semibold">
          {title}
        </h2>
        {description && <p className="mt-0.5 text-ink-muted">{description}</p>}
      </header>
      {children}
    </section>
  )
}
