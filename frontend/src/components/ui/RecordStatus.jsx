import StatusBadge from './StatusBadge.jsx'

const tones = {
  active: 'success',
  open: 'success',
  enrolled: 'success',
  approved: 'success',
  released: 'success',
  planned: 'info',
  submitted: 'info',
  under_moderation: 'info',
  pending: 'warning',
  withdrawn: 'warning',
  revision_required: 'warning',
  locked: 'danger',
  cancelled: 'danger',
  rejected: 'danger',
}

/** Badge for the status values of accounts, academic records, questions and papers. */
export default function RecordStatus({ status }) {
  const label = status.replaceAll('_', ' ')

  return (
    <StatusBadge tone={tones[status] ?? 'neutral'}>
      {label.charAt(0).toUpperCase() + label.slice(1)}
    </StatusBadge>
  )
}
