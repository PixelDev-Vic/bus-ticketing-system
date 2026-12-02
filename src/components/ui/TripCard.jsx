// Trip result card (Figure C1 step 4): time, bus type, fare, seats left.
import Button from './Button'
import { BusIcon } from '../icons'
import { peso, time, date } from '../../lib/format'

export default function TripCard({ trip, onSelect }) {
  const low = trip.seats_left <= 5
  return (
    <article className="card flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:gap-6">
      <div className="flex items-center gap-3 sm:w-40 sm:shrink-0">
        <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-gradient-to-b from-brand-500 to-brand-700 text-white shadow-(--shadow-button)">
          <BusIcon size={24} />
        </span>
        <div>
          <p className="text-xs font-medium text-muted">{trip.bus_type} bus</p>
          <p className="text-sm font-bold">{trip.plate_no}</p>
        </div>
      </div>

      <div className="flex min-w-0 flex-1 items-center gap-3">
        <div>
          <p className="text-2xl font-extrabold tracking-tight">{time(trip.departure_at)}</p>
          <p className="text-xs font-medium text-muted">{date(trip.departure_at)}</p>
        </div>
        <div className="mx-1 flex flex-1 items-center gap-1.5 text-muted" aria-hidden="true">
          <span className="size-2 rounded-full border-2 border-brand-400" />
          <span className="h-0.5 flex-1 rounded bg-[repeating-linear-gradient(90deg,var(--color-brand-200)_0_6px,transparent_6px_10px)]" />
          <span className="size-2 rounded-full bg-brand-500" />
        </div>
        <div className="text-right">
          <p className="text-sm font-bold">{trip.destination}</p>
          <p className="text-xs font-medium text-muted">from {trip.origin}</p>
        </div>
      </div>

      <div className="flex items-center justify-between gap-4 border-t border-line pt-4 sm:shrink-0 sm:border-t-0 sm:border-l sm:pt-0 sm:pl-6">
        <div>
          <p className="text-lg font-extrabold whitespace-nowrap text-brand-700">
            {peso(trip.fare)}
            <span className="text-xs font-medium text-muted"> /seat</span>
          </p>
          <p className={`text-xs font-semibold ${low ? 'text-red-600' : 'text-emerald-700'}`}>
            {trip.seats_left} seat{trip.seats_left === 1 ? '' : 's'} left
          </p>
        </div>
        <Button size="sm" onClick={() => onSelect(trip)}>
          Select seats
        </Button>
      </div>
    </article>
  )
}
