/** items: [label, value] pairs. */
export default function DetailList({ items }) {
  return (
    <dl className="grid gap-x-8 gap-y-4 p-5 @md:grid-cols-2">
      {items.map(([label, value]) => (
        <div key={label} className="min-w-0">
          <dt className="text-ink-muted">{label}</dt>
          <dd className="mt-0.5 font-medium wrap-anywhere whitespace-pre-line">{value}</dd>
        </div>
      ))}
    </dl>
  )
}
