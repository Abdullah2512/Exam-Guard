/** On very narrow panels, shows the last column's content under the main one. */
export function foldLastColumn(mainColumn, lastColumn) {
  return [
    {
      ...mainColumn,
      render: (row) => (
        <>
          {mainColumn.render(row)}
          <div className="mt-2 @xs:hidden">{lastColumn.render(row)}</div>
        </>
      ),
    },
    { ...lastColumn, className: `hidden @xs:table-cell ${lastColumn.className ?? ''}` },
  ]
}
