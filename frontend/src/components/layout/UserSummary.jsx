export default function UserSummary({ user, inverted = false, className = '' }) {
  return (
    <div className={`min-w-0 leading-tight ${className}`}>
      <p className={`truncate font-medium ${inverted ? 'text-surface' : ''}`}>{user.name}</p>
      <p className={`mt-0.5 truncate text-xs ${inverted ? 'text-line' : 'text-ink-muted'}`}>
        {user.role}
      </p>
    </div>
  )
}
