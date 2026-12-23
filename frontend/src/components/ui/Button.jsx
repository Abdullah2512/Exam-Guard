import { LoaderCircle } from 'lucide-react'

const variants = {
  primary: 'bg-teal text-surface enabled:hover:bg-charcoal',
  secondary: 'border bg-surface enabled:hover:bg-canvas',
  danger: 'bg-danger text-surface enabled:hover:bg-charcoal',
}

export default function Button({
  type = 'button',
  variant = 'primary',
  loading = false,
  disabled = false,
  className = '',
  children,
  ...props
}) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      className={`inline-flex h-11 items-center justify-center gap-2 px-4 font-medium disabled:cursor-not-allowed disabled:opacity-75 ${variants[variant]} ${className}`}
      {...props}
    >
      {loading && (
        <LoaderCircle className="size-4 animate-spin motion-reduce:animate-none" aria-hidden="true" />
      )}
      {children}
    </button>
  )
}
