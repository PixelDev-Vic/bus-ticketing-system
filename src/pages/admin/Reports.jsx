// Figure D1 Reports module: sales and occupancy per route and date.
import { useEffect, useMemo, useState } from 'react'
import api, { readError } from '../../lib/api'
import PageHeader from '../../components/layout/PageHeader'
import StatCard from '../../components/ui/StatCard'
import { TextField } from '../../components/ui/Field'
import { EmptyState, Loading, Notice } from '../../components/ui/Feedback'
import { ArmchairIcon, ChartSquareIcon, WalletMoneyIcon } from '../../components/icons'
import { addDays, dayLabel, peso, todayManila } from '../../lib/format'

export default function Reports() {
  const [range, setRange] = useState({ from: addDays(todayManila(), -7), to: todayManila() })
  const [rows, setRows] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!range.from || !range.to) return
    if (range.from > range.to) {
      setError('The start date must be on or before the end date.')
      return
    }
    setError('')
    setRows(null)
    api
      .get('/admin/reports', { params: range })
      .then((r) => setRows(r.data))
      .catch((err) => setError(readError(err).message))
  }, [range])

  const totals = useMemo(() => {
    const t = { sales: 0, sold: 0, capacity: 0, trips: 0 }
    for (const r of rows || []) {
      t.sales += r.sales
      t.sold += r.seats_sold
      t.capacity += r.capacity
      t.trips += r.trips
    }
    return t
  }, [rows])

  // Sales per route for the bar list
  const byRoute = useMemo(() => {
    const map = new Map()
    for (const r of rows || []) {
      const key = `${r.origin} → ${r.destination}`
      const cur = map.get(key) || { route: key, sales: 0, sold: 0, capacity: 0 }
      cur.sales += r.sales
      cur.sold += r.seats_sold
      cur.capacity += r.capacity
      map.set(key, cur)
    }
    return [...map.values()].sort((a, b) => b.sales - a.sales)
  }, [rows])
  const maxSales = Math.max(1, ...byRoute.map((r) => r.sales))
  const pct = (sold, cap) => (cap ? Math.round((sold / cap) * 100) : 0)

  return (
    <div>
      <PageHeader
        title="Reports"
        subtitle="Sales (minus released refunds) and seat occupancy by route and travel date."
      />

      <div className="card mb-5 grid gap-3 p-5 sm:grid-cols-2 lg:max-w-xl">
        <TextField
          label="From"
          type="date"
          value={range.from}
          onChange={(e) => setRange((r) => ({ ...r, from: e.target.value }))}
        />
        <TextField
          label="To"
          type="date"
          value={range.to}
          onChange={(e) => setRange((r) => ({ ...r, to: e.target.value }))}
        />
      </div>

      <Notice tone="error" className="mb-4">
        {error}
      </Notice>
      {!rows && !error && <Loading />}

      {rows && (
        <>
          <div className="grid gap-4 sm:grid-cols-3">
            <StatCard
              highlight
              icon={WalletMoneyIcon}
              label="Sales"
              value={peso(totals.sales)}
              note={`${totals.trips} trips`}
            />
            <StatCard icon={ArmchairIcon} label="Seats sold" value={totals.sold} note={`of ${totals.capacity} seats`} />
            <StatCard
              icon={ChartSquareIcon}
              label="Occupancy"
              value={`${pct(totals.sold, totals.capacity)}%`}
              note="Seats sold ÷ seats offered"
            />
          </div>

          {rows.length === 0 ? (
            <div className="card mt-6">
              <EmptyState icon={ChartSquareIcon} title="No trips in this date range" />
            </div>
          ) : (
            <div className="mt-6 grid gap-6 xl:grid-cols-[1fr_1.6fr]">
              <section className="card p-5" aria-labelledby="by-route">
                <h2 id="by-route" className="font-bold">
                  Sales by route
                </h2>
                <ul className="mt-4 grid gap-4">
                  {byRoute.map((r) => (
                    <li key={r.route}>
                      <div className="flex justify-between text-sm">
                        <span className="font-semibold">{r.route}</span>
                        <span className="font-bold">{peso(r.sales)}</span>
                      </div>
                      <div className="mt-1.5 h-2.5 overflow-hidden rounded-full bg-brand-50">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-brand-500 to-brand-700"
                          style={{ width: `${(r.sales / maxSales) * 100}%` }}
                        />
                      </div>
                      <p className="mt-1 text-xs text-muted">{pct(r.sold, r.capacity)}% occupancy</p>
                    </li>
                  ))}
                </ul>
              </section>

              <section className="card overflow-x-auto" aria-label="Report per route and date" tabIndex={0}>
                <table className="w-full text-left text-sm">
                  <thead className="bg-mist text-xs text-muted">
                    <tr>
                      {['Date', 'Route', 'Trips', 'Seats sold', 'Occupancy', 'Sales'].map((h) => (
                        <th key={h} className="px-4 py-3 font-semibold whitespace-nowrap">
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {rows.map((r) => (
                      <tr key={`${r.travel_date}-${r.origin}-${r.destination}`}>
                        <td className="px-4 py-3 whitespace-nowrap">{dayLabel(r.travel_date)}</td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          {r.origin} → {r.destination}
                        </td>
                        <td className="px-4 py-3">{r.trips}</td>
                        <td className="px-4 py-3">
                          {r.seats_sold}/{r.capacity}
                        </td>
                        <td className="px-4 py-3">{pct(r.seats_sold, r.capacity)}%</td>
                        <td className="px-4 py-3 font-semibold whitespace-nowrap">{peso(r.sales)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </section>
            </div>
          )}
        </>
      )}
    </div>
  )
}
