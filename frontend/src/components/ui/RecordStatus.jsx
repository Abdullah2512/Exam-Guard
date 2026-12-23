import StatusBadge from './StatusBadge.jsx'

const tones = {
  active: 'success',
  open: 'success',
  enrolled: 'success',
  planned: 'info',
  pending: 'warning',
  withdrawn: 'warning',
  locked: 'danger',
  cancelled: 'danger',
}

/** Badge for the status values shared by accounts and academic records. */
export default function RecordStatus({ status }) {
  return (
    <StatusBadge tone={tones[status] ?? 'neutral'}>
      {status.charAt(0).toUpperCase() + status.slice(1)}
    </StatusBadge>
  )
}
