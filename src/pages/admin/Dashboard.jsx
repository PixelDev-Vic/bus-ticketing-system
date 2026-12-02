// Figure D1: admin dashboard — today's trips, seats sold, sales. Modules are chosen from the sidebar.
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import api, { readError } from '../../lib/api'
import PageHeader from '../../components/layout/PageHeader'
import StatCard from '../../components/ui/StatCard'
import { Loading, Notice, StatusBadge } from '../../components/ui/Feedback'
import { ArmchairIcon, ClipboardListIcon, RefreshIcon, WalletMoneyIcon } from '../../components/icons'
import { dateLong, peso, time } from '../../lib/format'

export default function AdminDashboard() {
  const [stats, setStats] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    api
      .get('/admin/stats')
      .then((r) => setStats(r.data))
      .catch((err) => setError(readError(err).message))
  }, [])

  if (error) return <Notice tone="error">{error}</Notice>
  if (!stats) return <Loading />

  return (
    <div>
      <PageHeader title="Dashboard" subtitle={`Today, ${dateLong(new Date())}`} />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          highlight
          icon={WalletMoneyIcon}
          label="Sales today"
          value={peso(stats.sales)}
          note="Payments received today"
        />
        <StatCard
          icon={ArmchairIcon}
          label="Seats sold today"
          value={stats.seatsSold}
          note={`On ${stats.trips.length} trips leaving today`}
        />
        <Link to="/admin/bookings?status=reserved">
          <StatCard
            icon={ClipboardListIcon}
            label="Reserved, unpaid"
            value={stats.reservations}
            note="Waiting for counter payment"
          />
        </Link>
        <Link to="/admin/bookings?status=refund">
          <StatCard icon={RefreshIcon} label="Refund requests" value={stats.refunds} note="Waiting to be released" />
        </Link>
      </div>

      <div className="mt-6">
        <section className="card max-w-3xl p-5" aria-labelledby="today">
          <div className="flex items-center justify-between">
            <h2 id="today" className="font-bold">
              Today's trips
            </h2>
            <Link to="/admin/trips" className="text-sm font-semibold text-brand-700 hover:underline">
              All trips
            </Link>
          </div>
          {stats.trips.length === 0 ? (
            <p className="py-10 text-center text-sm text-muted">No trips today.</p>
          ) : (
            <ul className="mt-4 divide-y divide-line">
              {stats.trips.map((t) => {
                const pct = Math.round((t.seats_sold / t.seats) * 100)
                return (
                  <li key={t.id}>
                    <Link
                      to={`/admin/bookings?tripId=${t.id}`}
                      className="flex items-center gap-4 py-3 hover:opacity-80"
                    >
                      <span className="w-20 shrink-0 font-bold">{time(t.departure_at)}</span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold">
                          {t.origin} → {t.destination}
                        </p>
                        <div className="mt-1.5 flex items-center gap-2">
                          <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-brand-50">
                            <span className="block h-full rounded-full bg-brand-500" style={{ width: `${pct}%` }} />
                          </span>
                          <span className="w-16 text-right text-xs text-muted">
                            {t.seats_sold}/{t.seats}
                          </span>
                        </div>
                      </div>
                      <span className="hidden sm:block">
                        <StatusBadge status={t.status} />
                      </span>
                    </Link>
                  </li>
                )
              })}
            </ul>
          )}
        </section>
      </div>
    </div>
  )
}
