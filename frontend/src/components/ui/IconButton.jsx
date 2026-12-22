export default function IconButton({ icon: Icon, label, className = '', ...props }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={`relative inline-flex size-10 shrink-0 items-center justify-center ${className}`}
      {...props}
    >
      <Icon className="size-5" aria-hidden="true" />
    </button>
  )
}
