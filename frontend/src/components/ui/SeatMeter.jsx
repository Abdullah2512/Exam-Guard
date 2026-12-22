const SEATS = 10

/** Ten seats, filled in proportion to how many candidates have been seated. */
export default function SeatMeter({ allocated, total }) {
  const ratio = total > 0 ? allocated / total : 0
  // Round down so the row only looks full when every candidate has a seat.
  const filled = Math.floor(ratio * SEATS)

  return (
    <div>
      <p className="whitespace-nowrap tabular-nums">
        {allocated} of {total}
      </p>
      <div className="mt-1.5 flex gap-0.5" aria-hidden="true">
        {Array.from({ length: SEATS }, (_, seat) => (
          <span key={seat} className={`size-2 ${seat < filled ? 'bg-teal' : 'bg-line'}`} />
        ))}
      </div>
    </div>
  )
}
