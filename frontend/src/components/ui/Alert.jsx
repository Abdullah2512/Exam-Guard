import { CircleAlert, Info } from 'lucide-react'

const tones = {
  danger: { icon: CircleAlert, role: 'alert', box: 'border-danger', iconColor: 'text-danger' },
  info: { icon: Info, role: 'status', box: 'border-teal bg-teal-light', iconColor: 'text-teal' },
}

export default function Alert({ tone = 'danger', className = '', children }) {
  const { icon: Icon, role, box, iconColor } = tones[tone]

  return (
    <div role={role} className={`flex items-start gap-2.5 border px-3.5 py-3 ${box} ${className}`}>
      <Icon className={`mt-0.5 size-4 shrink-0 ${iconColor}`} aria-hidden="true" />
      <p>{children}</p>
    </div>
  )
}
