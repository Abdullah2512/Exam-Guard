import StatusBadge from './StatusBadge.jsx'

const tones = {
  active: 'success',
  open: 'success',
  enrolled: 'success',
  approved: 'success',
  released: 'success',
  in_progress: 'success',
  confirmed: 'success',
  published: 'success',
  applied: 'success',
  completed: 'success',
  resolved: 'success',
  planned: 'info',
  scheduled: 'info',
  submitted: 'info',
  under_moderation: 'info',
  under_review: 'info',
  requested: 'info',
  pending: 'warning',
  assigned: 'warning',
  withdrawn: 'warning',
  revision_required: 'warning',
  locked: 'danger',
  cancelled: 'danger',
  rejected: 'danger',
}

/** Badge for the API's status values. `tone` replaces the one that usually fits the status. */
export default function RecordStatus({ status, tone = tones[status] ?? 'neutral' }) {
  const label = status.replaceAll('_', ' ')

  return (
    <StatusBadge tone={tone}>
      {label.charAt(0).toUpperCase() + label.slice(1)}
    </StatusBadge>
  )
}
