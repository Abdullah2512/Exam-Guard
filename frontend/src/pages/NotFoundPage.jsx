import { FileQuestion } from 'lucide-react'
import EmptyState from '../components/ui/EmptyState.jsx'

export default function NotFoundPage() {
  return (
    <EmptyState icon={FileQuestion} title="There is no page at this address">
      <p>Check the link, or choose a section from the navigation.</p>
    </EmptyState>
  )
}
