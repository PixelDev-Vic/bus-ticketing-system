// Figure C2 steps (1)–(4): load seat map → pick N seats → request hold → hold 10 minutes.
import { useCallback, useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import api, { readError } from '../../lib/api'
import { useBookingStore } from '../../store/bookingStore'
import PageHeader from '../../components/layout/PageHeader'
import SeatMap, { SeatLegend } from '../../components/ui/SeatMap'
import Button from '../../components/ui/Button'
import { Loading, Notice } from '../../components/ui/Feedback'
import { ArmchairIcon, BusIcon, ClockCircleIcon } from '../../components/icons'
import { date, dateLong, peso, time } from '../../lib/format'

export default function SeatSelect() {
  const { tripId } = useParams()
  const navigate = useNavigate()
  const passengers = useBookingStore((s) => Number(s.search.passengers) || 1)
  const chooseTrip = useBookingStore((s) => s.chooseTrip)
  const setHold = useBookingStore((s) => s.setHold)

  const [trip, setTrip] = useState(null)
  const [selected, setSelected] = useState([])
  const [error, setError] = useState('')
  const [hint, setHint] = useState('')
  const [holding, setHolding] = useState(false)

  const load = useCallback(async () => {
    try {
      const { data } = await api.get(`/trips/${tripId}`)
      setTrip(data)
      chooseTrip(data)
      // Seats this passenger already holds stay picked.
      setSelected(
        data.seats
          .filter((s) => s.status === 'mine')
          .map((s) => s.seat_no)
          .slice(0, passengers),
      )
    } catch (err) {
      setError(readError(err).message)
    }
  }, [tripId, passengers, chooseTrip])

  useEffect(() => {
    load()
  }, [load])

  const toggle = (seatNo) => {
    setError('')
    setHint('')
    if (selected.includes(seatNo)) {
      setSelected(selected.filter((n) => n !== seatNo))
    } else if (selected.length >= passengers) {
      setHint(`You are booking ${passengers} seat${passengers > 1 ? 's' : ''}. Tap a picked seat to remove it first.`)
    } else {
      setSelected([...selected, seatNo])
    }
  }

  // Seats picked = no. of passengers? → request seat hold → seats still free?
  const continueToCheckout = async () => {
    if (selected.length !== passengers) {
      setError(`Select ${passengers} seat${passengers > 1 ? 's' : ''}. You picked ${selected.length}.`)
      return
    }
    setHolding(true)
    try {
      const { data } = await api.post(`/trips/${tripId}/hold`, { seats: selected, passengers })
      setHold(data.seats, data.held_until)
      navigate('/checkout')
    } catch (err) {
      setError(readError(err).message)
      setSelected([])
      await load() // back to step 1: reload the seat map
    } finally {
      setHolding(false)
    }
  }

  if (!trip) {
    return (
      <div className="page">
        {error ? <Notice tone="error">{error}</Notice> : <Loading label="Loading seat map…" />}
      </div>
    )
  }

  const mapSeats = trip.seats.map((s) => (s.status === 'mine' ? { ...s, status: 'available' } : s))
  const total = trip.fare * selected.length
  const open = trip.status === 'scheduled' && new Date(trip.departure_at) > new Date()

  return (
    <div className="page">
      <PageHeader title="Choose your seats" subtitle={`${trip.origin} → ${trip.destination}`} back />

      <div className="grid gap-6 lg:grid-cols-[1fr_380px] lg:items-start">
        <div className="order-2 min-w-0 lg:order-1">
          <div className="card p-4 sm:p-8">
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
              <SeatLegend />
              <span className="text-sm font-semibold text-muted">
                {trip.seats_left} of {trip.total_seats} free
              </span>
            </div>
            <div className="overflow-x-auto">
              <SeatMap seats={mapSeats} busType={trip.bus_type} selected={selected} onToggle={toggle} />
            </div>
          </div>
        </div>

        <aside className="order-1 lg:sticky lg:top-28 lg:order-2">
          <div className="card p-5">
            <div className="flex items-center gap-3">
              <span className="grid size-12 place-items-center rounded-2xl bg-gradient-to-b from-brand-500 to-brand-700 text-white">
                <BusIcon size={24} />
              </span>
              <div>
                <p className="font-bold">
                  {trip.origin} → {trip.destination}
                </p>
                <p className="text-sm text-muted">
                  <span className="sm:hidden">{date(trip.departure_at)}</span>
                  <span className="hidden sm:inline">{dateLong(trip.departure_at)}</span> · {time(trip.departure_at)}
                </p>
              </div>
            </div>
            <div className="mt-4 flex flex-wrap gap-2">
              <span className="tag">{trip.bus_type}</span>
              <span className="tag">{trip.plate_no}</span>
              <span className="tag">{peso(trip.fare)} / seat</span>
            </div>

            <div className="mt-5 hidden border-t border-line pt-5 md:block">
              <p className="flex items-center gap-2 text-sm font-semibold">
                <ArmchairIcon size={18} className="text-brand-600" />
                Seats picked: {selected.length} of {passengers}
              </p>
              <div className="mt-3 flex min-h-8 flex-wrap gap-2">
                {selected.length ? (
                  [...selected]
                    .sort((a, b) => a - b)
                    .map((n) => (
                      <span key={n} className="rounded-lg bg-brand-100 px-2.5 py-1 text-sm font-bold text-brand-800">
                        Seat {n}
                      </span>
                    ))
                ) : (
                  <span className="text-sm text-muted">Tap seats on the map.</span>
                )}
              </div>
              <p className="mt-4 flex items-center gap-2 text-xs text-muted">
                <ClockCircleIcon size={16} /> Your seats are held for 10 minutes while you pay.
              </p>
            </div>

            <div className="mt-5 grid gap-3">
              {!open && <Notice tone="warning">This trip is no longer open for booking.</Notice>}
              <Notice tone="error">{error}</Notice>
              <Notice tone="info">{hint}</Notice>
              <div className="hidden items-center justify-between md:flex">
                <span className="text-sm text-muted">Regular fare total</span>
                <span className="text-xl font-extrabold">{peso(total)}</span>
              </div>
              <div className="hidden md:block">
                <Button size="lg" className="w-full" loading={holding} disabled={!open} onClick={continueToCheckout}>
                  Hold seats and continue
                </Button>
              </div>
            </div>
          </div>
        </aside>
      </div>

      {/* Phone: floating action bar above the tab bar */}
      <div className="fixed inset-x-0 bottom-24 z-30 px-4 md:hidden">
        <div className="glass flex items-center justify-between gap-3 rounded-full py-2 pr-2 pl-5 shadow-(--shadow-float)">
          <div>
            <p className="text-[11px] text-muted">
              {selected.length}/{passengers} seats
            </p>
            <p className="font-extrabold">{peso(total)}</p>
          </div>
          <Button loading={holding} disabled={!open} onClick={continueToCheckout}>
            Hold seats
          </Button>
        </div>
      </div>
    </div>
  )
}
