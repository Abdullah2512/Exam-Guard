const groupByRow = (seats) => {
  const rows = new Map()
  for (const seat of seats) {
    const label = seat.rowLabel ?? ''
    rows.set(label, [...(rows.get(label) ?? []), seat])
  }
  return [...rows]
}

const base = 'flex min-h-10 min-w-14 items-center justify-center border px-1.5 text-xs wrap-anywhere tabular-nums'

/**
 * A room's seats, row by row. `takenIds` (a Set) fills the allocated ones.
 * With `onSelect`, each seat is a button and `selectedId` marks the chosen one.
 */
export default function SeatMap({ seats, takenIds, selectedId, onSelect }) {
  return (
    <div className="max-h-96 overflow-y-auto p-5">
      <ul className="space-y-3">
        {groupByRow(seats).map(([rowLabel, rowSeats]) => (
          <li key={rowLabel} className="flex gap-3">
            <span className="w-8 shrink-0 pt-2.5 text-xs font-medium wrap-anywhere text-ink-muted">
              {rowLabel && <span className="sr-only">Row </span>}
              {rowLabel}
            </span>
            <ul className="flex min-w-0 flex-wrap gap-1.5">
              {rowSeats.map(({ id, seatCode }) => {
                const isFilled = takenIds?.has(id) || id === selectedId
                const classes = `${base} ${isFilled ? 'border-teal bg-teal text-surface' : 'bg-surface'}`
                return (
                  <li key={id}>
                    {onSelect ? (
                      <button
                        type="button"
                        aria-label={`Seat ${seatCode}`}
                        aria-pressed={id === selectedId}
                        onClick={() => onSelect(id === selectedId ? null : id)}
                        className={`${classes} ${isFilled ? '' : 'hover:border-teal'}`}
                      >
                        {seatCode}
                      </button>
                    ) : (
                      <span className={classes}>
                        {seatCode}
                        {takenIds && <span className="sr-only">{isFilled ? ', taken' : ', free'}</span>}
                      </span>
                    )}
                  </li>
                )
              })}
            </ul>
          </li>
        ))}
      </ul>
    </div>
  )
}
