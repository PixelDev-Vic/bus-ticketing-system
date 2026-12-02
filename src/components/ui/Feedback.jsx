// Notices, status badges, loading and empty states.
import { CheckCircleIcon, DangerCircleIcon, InfoCircleIcon } from '../icons'

const TONES = {
  error: ['bg-red-50 text-red-700 border-red-100', DangerCircleIcon],
  success: ['bg-emerald-50 text-emerald-700 border-emerald-100', CheckCircleIcon],
  info: ['bg-brand-50 text-brand-800 border-brand-100', InfoCircleIcon],
  warning: ['bg-amber-50 text-amber-800 border-amber-100', InfoCircleIcon],
}

export function Notice({ tone = 'info', children, className = '' }) {
  if (!children) return null
  const [classes, Icon] = TONES[tone]
  return (
    <div
      role={tone === 'error' ? 'alert' : 'status'}
      className={`nudge-in flex items-start gap-2.5 rounded-2xl border px-4 py-3 text-sm font-medium ${classes} ${className}`}
    >
      <Icon size={20} className="mt-px shrink-0" />
      <div>{children}</div>
    </div>
  )
}

const STATUS = {
  pending: ['Awaiting payment', 'bg-amber-100 text-amber-800'],
  reserved: ['Reserved', 'bg-amber-100 text-amber-800'],
  paid: ['Booked', 'bg-emerald-100 text-emerald-800'],
  completed: ['Completed', 'bg-slate-100 text-slate-700'],
  cancelled: ['Cancelled', 'bg-red-100 text-red-700'],
  scheduled: ['Scheduled', 'bg-brand-100 text-brand-800'],
  departed: ['Departed', 'bg-slate-100 text-slate-700'],
}

export function StatusBadge({ status, className = '' }) {
  const [label, classes] = STATUS[status] || [status, 'bg-slate-100 text-slate-700']
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold whitespace-nowrap ${classes} ${className}`}
    >
      {label}
    </span>
  )
}

export function Loading({ label = 'Loading…' }) {
  return (
    <div
      className="loading-in flex items-center justify-center gap-3 py-16 text-sm font-medium text-muted"
      role="status"
    >
      <span className="size-5 animate-spin rounded-full border-2 border-brand-500 border-r-transparent" />
      {label}
    </div>
  )
}

export function EmptyState({ icon: Icon, title, children, action }) {
  return (
    <div className="flex flex-col items-center px-6 py-14 text-center">
      {Icon && (
        <span className="mb-4 grid size-14 place-items-center rounded-2xl bg-brand-50 text-brand-600">
          <Icon size={28} />
        </span>
      )}
      <p className="text-base font-bold">{title}</p>
      {children && <p className="mt-1 max-w-sm text-sm text-muted">{children}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  )
}
