// Passenger dashboard: next trip, booking counts, and notices (e.g. a trip cancelled by the admin).
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import api from '../../lib/api'
import { useAuthStore } from '../../store/authStore'
import Button from '../../components/ui/Button'
import StatCard from '../../components/ui/StatCard'
import { Loading, StatusBadge } from '../../components/ui/Feedback'
import {
  ArrowRightUpIcon,
  BellIcon,
  CheckCircleIcon,
  MagnifierIcon,
  QrCodeIcon,
  TicketIcon,
} from '../../components/icons'
import { dateLong, dateTime, peso, time } from '../../lib/format'

export default function PassengerDashboard() {
  const user = useAuthStore((s) => s.user)
  const [bookings, setBookings] = useState(null)
  const [notices, setNotices] = useState([])

  useEffect(() => {
    api
      .get('/bookings/mine')
      .then((r) => setBookings(r.data))
      .catch(() => setBookings([]))
    api
      .get('/bookings/notifications/all')
      .then((r) => setNotices(r.data))
      .catch(() => setNotices([]))
  }, [])

  const markRead = async () => {
    await api.post('/bookings/notifications/read')
    setNotices((list) => list.map((n) => ({ ...n, is_read: true })))
  }

  if (!bookings)
    return (
      <div className="page">
        <Loading />
      </div>
    )

  const upcoming = bookings
    .filter((b) => ['pending', 'reserved', 'paid'].includes(b.status))
    .sort((a, b) => new Date(a.departure_at) - new Date(b.departure_at))
  const next = upcoming[0]
  const completed = bookings.filter((b) => b.status === 'completed').length
  const unread = notices.filter((n) => !n.is_read).length

  return (
    <div className="page">
      <div className="mb-6 flex items-center justify-between">
        <div>
          <p className="text-sm text-muted">Passenger dashboard</p>
          <h1 className="text-2xl font-extrabold tracking-tight md:text-3xl">Hi, {user.name.split(' ')[0]}</h1>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <div className="grid gap-6">
          {next ? (
            <Link
              to={`/tickets/${next.id}`}
              className="press hero-gradient block rounded-(--radius-card) p-6 text-white shadow-(--shadow-float)"
            >
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-sm text-white/90">Your next trip</p>
                  <p className="mt-1 text-2xl font-extrabold">
                    {next.origin} → {next.destination}
                  </p>
                  <p className="mt-1 text-sm text-white/90">
                    {dateLong(next.departure_at)} · {time(next.departure_at)}
                  </p>
                </div>
                <span className="grid size-14 place-items-center rounded-2xl bg-white text-ink">
                  <QrCodeIcon size={30} />
                </span>
              </div>
              <div className="mt-5 flex flex-wrap gap-2">
                {next.passengers.map((p) => (
                  <span
                    key={p.id}
                    className="rounded-lg border border-white/30 bg-white/15 px-2.5 py-1 text-xs font-semibold"
                  >
                    Seat {p.seat_no}
                  </span>
                ))}
                <span className="rounded-lg border border-white/30 bg-white/15 px-2.5 py-1 text-xs font-semibold">
                  {next.ref_no}
                </span>
              </div>
              <div className="mt-6 flex items-center justify-between">
                <StatusBadge status={next.status} className="bg-white! text-ink!" />
                <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-4 py-2 text-sm font-semibold text-ink">
                  Open e-ticket <ArrowRightUpIcon size={16} />
                </span>
              </div>
              {next.status === 'reserved' && (
                <p className="mt-4 rounded-2xl bg-white/15 px-4 py-3 text-sm">
                  Pay {peso(next.total)} at the counter before{' '}
                  {dateTime(new Date(new Date(next.departure_at).getTime() - 36e5))}.
                </p>
              )}
            </Link>
          ) : (
            <div className="card flex flex-col items-start gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-lg font-bold">No upcoming trips</p>
                <p className="text-sm text-muted">Search a route and pick your seats.</p>
              </div>
              <Button to="/?book=1">
                <MagnifierIcon size={18} /> Search trips
              </Button>
            </div>
          )}

          <div className="grid grid-cols-2 gap-4">
            <StatCard icon={TicketIcon} label="Upcoming" value={upcoming.length} note="Booked or reserved" />
            <StatCard icon={CheckCircleIcon} label="Completed" value={completed} note="Trips taken" />
          </div>
        </div>

        <section className="card p-5" aria-labelledby="notices">
          <div className="flex items-center justify-between">
            <h2 id="notices" className="flex items-center gap-2 font-bold">
              <BellIcon size={20} className="text-brand-600" /> Notices
              {unread > 0 && <span className="rounded-full bg-red-500 px-2 py-0.5 text-xs text-white">{unread}</span>}
            </h2>
            {unread > 0 && (
              <button onClick={markRead} className="text-sm font-semibold text-brand-700 hover:underline">
                Mark all read
              </button>
            )}
          </div>
          {notices.length === 0 ? (
            <p className="mt-6 pb-4 text-center text-sm text-muted">
              No notices. Trip changes and refunds show up here.
            </p>
          ) : (
            <ul className="mt-4 grid gap-3">
              {notices.map((n) => (
                <li
                  key={n.id}
                  className={`rounded-2xl p-4 text-sm ${n.is_read ? 'bg-mist text-muted' : 'bg-brand-50 text-ink'}`}
                >
                  <p>{n.message}</p>
                  <p className="mt-1 text-xs text-muted">{dateTime(n.created_at)}</p>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  )
}
