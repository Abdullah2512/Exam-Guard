/**
 * Columns: { key, header, render(row), className? }.
 * Use `className` with container-query utilities (e.g. `hidden @lg:table-cell`)
 * to drop secondary columns when the surrounding Panel is narrow.
 */
export default function DataTable({ caption, columns, rows }) {
  return (
    <table className="w-full text-left">
      <caption className="sr-only">{caption}</caption>
      <thead className="bg-canvas text-xs text-ink-muted">
        <tr>
          {columns.map(({ key, header, className = '' }) => (
            <th
              key={key}
              scope="col"
              className={`px-3 py-2.5 font-medium first:pl-5 last:pr-5 ${className}`}
            >
              {header}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <tr key={row.id} className="border-t">
            {columns.map(({ key, render, className = '' }) => (
              <td
                key={key}
                className={`px-3 py-3.5 align-top first:pl-5 last:pr-5 ${className}`}
              >
                {render(row)}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  )
}
