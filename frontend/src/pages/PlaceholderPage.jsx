import EmptyState from '../components/ui/EmptyState.jsx'

export default function PlaceholderPage({ item }) {
  return (
    <EmptyState icon={item.icon} title={`${item.label} is not available yet`}>
      <p>This module has not been built. It will cover:</p>
      <p className="mt-1 text-ink">{item.summary}</p>
    </EmptyState>
  )
}
