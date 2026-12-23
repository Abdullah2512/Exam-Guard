import { getItemForUser } from '../app/navigation.js'
import EmptyState from '../components/ui/EmptyState.jsx'
import { useAuth } from '../features/auth/useAuth.js'

/** Rendered inside RoleRoute, so the user's roles include the item. */
export default function PlaceholderPage({ item }) {
  const { user } = useAuth()
  const { icon, summary } = getItemForUser(item, user)

  return (
    <EmptyState icon={icon} title="This page is not available yet">
      <p>This module has not been built. It will cover:</p>
      <p className="mt-1 text-ink">{summary}</p>
    </EmptyState>
  )
}
