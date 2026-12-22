import { Lock } from 'lucide-react'
import { getItemForUser } from '../app/navigation.js'
import EmptyState from '../components/ui/EmptyState.jsx'
import { useAuth } from '../features/auth/useAuth.js'

export default function PlaceholderPage({ item }) {
  const { user } = useAuth()
  const userItem = getItemForUser(item, user)

  if (!userItem) {
    return (
      <EmptyState icon={Lock} title="Your role does not include this page">
        <p>If you need access, ask an administrator to update your roles.</p>
      </EmptyState>
    )
  }

  return (
    <EmptyState icon={userItem.icon} title="This page is not available yet">
      <p>This module has not been built. It will cover:</p>
      <p className="mt-1 text-ink">{userItem.summary}</p>
    </EmptyState>
  )
}
