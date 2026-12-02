// A booking in My Bookings / the passenger dashboard (styled like the reference "Job List" card).
import Button from './ui/Button'
import { StatusBadge } from './ui/Feedback'
import { ClockCircleIcon, TicketIcon } from './icons'
import { date, peso, time } from '../lib/format'

export function canCancel(b) {
  const open = ['pending', 'reserved', 'paid'].includes(b.status)
  return (
    open &&
    b.trip_status === 'scheduled' &&
    new Date(b.departure_at) > new Date() &&
    !b.passengers.some((p) => p.boarded)
  )
}

export default function BookingCard({ booking: b, onCancel }) {
  return (
    <article className="card min-w-0 p-5">
      <div className="flex items-start gap-3">
        <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-gradient-to-b from-brand-500 to-brand-700 text-white">
          <TicketIcon size={24} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-xs font-medium text-muted">{b.ref_no}</p>
          <p className="truncate text-lg font-bold">
            {b.origin} → {b.destination}
          </p>
        </div>
        <StatusBadge status={b.status} />
      </div>

      <p className="mt-3 text-lg font-extrabold">
        {peso(b.total)}
        <span className="text-xs font-medium text-muted">
          {' '}
          · {b.passengers.length} seat{b.passengers.length > 1 ? 's' : ''}
        </span>
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        {b.passengers.map((p) => (
          <span key={p.id} className="tag">
            Seat {p.seat_no}
          </span>
        ))}
        <span className="tag">{b.bus_type}</span>
      </div>

      {b.status === 'cancelled' && b.refund_amount > 0 && (
        <p className="mt-3 text-sm font-medium text-brand-800">
          Refund {peso(b.refund_amount)} · {b.refund_status === 'released' ? 'released' : 'waiting for release'}
        </p>
      )}

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
        <span className="flex items-center gap-1.5 text-sm text-muted">
          <ClockCircleIcon size={16} /> {date(b.departure_at)}, {time(b.departure_at)}
        </span>
        <div className="flex gap-2">
          {onCancel && b.status !== 'cancelled' && (
            <Button size="sm" variant="danger" onClick={() => onCancel(b)}>
              Cancel
            </Button>
          )}
          <Button size="sm" to={`/tickets/${b.id}`}>
            View ticket
          </Button>
        </div>
      </div>
    </article>
  )
}
