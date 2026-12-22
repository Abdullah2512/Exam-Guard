export default function Avatar({ initials }) {
  return (
    <span
      className="flex size-9 shrink-0 items-center justify-center bg-teal text-xs font-semibold text-surface"
      aria-hidden="true"
    >
      {initials}
    </span>
  )
}
