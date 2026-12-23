import { Lock } from 'lucide-react'
import EmptyState from '../components/ui/EmptyState.jsx'

export default function NoAccess() {
  return (
    <EmptyState icon={Lock} title="Your role does not include this page">
      <p>If you need access, ask an administrator to update your roles.</p>
    </EmptyState>
  )
}
