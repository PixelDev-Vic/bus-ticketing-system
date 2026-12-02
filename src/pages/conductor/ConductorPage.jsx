// Figure D2. Conductor boarding flow:
// (1) today's trip → (2) passenger list → (3) scan QR / type ref → checks → ID check → (4) Boarded → (5) Departed
import { useCallback, useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import api, { readError } from '../../lib/api'
import { useAuthStore } from '../../store/authStore'
import QrScanner from '../../components/QrScanner'
import Button from '../../components/ui/Button'
import Chip from '../../components/ui/Chip'
import { ConfirmModal } from '../../components/ui/Modal'
import { TextField } from '../../components/ui/Field'
import { EmptyState, Loading, Notice, StatusBadge } from '../../components/ui/Feedback'
import {
  BusIcon,
  CameraIcon,
  CheckCircleIcon,
  CloseCircleIcon,
  MagnifierIcon,
  UserIdIcon,
} from '../../components/icons'
import { DISCOUNTS, date, peso, time } from '../../lib/format'

export default function ConductorPage() {
  const user = useAuthStore((s) => s.user)
  const [params, setParams] = useSearchParams()
  const [trips, setTrips] = useState(null)
  const [trip, setTrip] = useState(null)
  const [error, setError] = useState('')
  const [scanning, setScanning] = useState(params.get('scan') === '1')
  const [ref, setRef] = useState('')
  const [checkError, setCheckError] = useState('')
  const [ticket, setTicket] = useState(null)
  const [idShown, setIdShown] = useState({})
  const [result, setResult] = useState('')
  const [busy, setBusy] = useState(false)
  const [confirmDepart, setConfirmDepart] = useState(false)

  // (1) Open today's assigned trips
  useEffect(() => {
    api
      .get('/conductor/trips')
      .then(({ data }) => setTrips(data))
      .catch((err) => setError(readError(err).message))
  }, [])

  // The selected trip, or the next one still waiting to leave.
  const defaultTrip = trips?.find((t) => t.status === 'scheduled') || trips?.[0]
  const tripId = params.get('trip') || (defaultTrip ? String(defaultTrip.id) : null)

  // The "Scan ticket" tab button opens the camera.
  useEffect(() => {
    if (params.get('scan') === '1') setScanning(true)
  }, [params])

  // (2) Load passenger list
  const loadTrip = useCallback(() => {
    if (!tripId) return
    api
      .get(`/conductor/trips/${tripId}`)
      .then((r) => setTrip(r.data))
      .catch((err) => setError(readError(err).message))
  }, [tripId])

  useEffect(() => {
    setTrip(null)
    loadTrip()
  }, [loadTrip])

  // (3) Scan QR or type reference no. → found for this trip? → paid and not boarded?
  const check = async (value) => {
    const code = (value ?? ref).trim().toUpperCase()
    setScanning(false)
    setResult('')
    setTicket(null)
    if (!code) {
      setCheckError('Scan the QR code or type the reference no.')
      return
    }
    setRef(code)
    setBusy(true)
    setCheckError('')
    try {
      const { data } = await api.post(`/conductor/trips/${tripId}/verify`, { ref: code })
      setTicket(data)
      setIdShown({})
    } catch (err) {
      setCheckError(readError(err).message)
    } finally {
      setBusy(false)
    }
  }

  // Discounted fare? → valid ID shown? → collect difference → (4) mark Boarded
  const waiting = ticket?.passengers.filter((p) => !p.boarded) || []
  const toCollect = waiting
    .filter((p) => p.discount_type !== 'none' && !idShown[p.id])
    .reduce((sum, p) => sum + (p.base_fare - p.fare), 0)

  const board = async () => {
    setBusy(true)
    try {
      const { data } = await api.post(`/conductor/trips/${tripId}/board`, { ref: ticket.ref_no, idShown })
      setResult(
        `${data.boarded} passenger${data.boarded > 1 ? 's' : ''} boarded on ${ticket.ref_no}.` +
          (data.collected > 0 ? ` Collected ${peso(data.collected)} fare difference.` : ''),
      )
      setTicket(null)
      setRef('')
      loadTrip()
    } catch (err) {
      setCheckError(readError(err).message)
    } finally {
      setBusy(false)
    }
  }

  // (5) Mark trip Departed
  const depart = async () => {
    setBusy(true)
    try {
      await api.post(`/conductor/trips/${tripId}/depart`)
      setResult('Trip marked Departed. Have a safe trip!')
      loadTrip()
      setTrips((list) => list.map((t) => (String(t.id) === tripId ? { ...t, status: 'departed' } : t)))
    } catch (err) {
      setError(readError(err).message)
    } finally {
      setBusy(false)
      setConfirmDepart(false)
    }
  }

  if (error)
    return (
      <div className="page">
        <Notice tone="error">{error}</Notice>
      </div>
    )
  if (!trips)
    return (
      <div className="page">
        <Loading />
      </div>
    )
  if (!trips.length) {
    return (
      <div className="page">
        <div className="card">
          <EmptyState icon={BusIcon} title="No trips assigned today">
            Your trips for today and tomorrow will show up here.
          </EmptyState>
        </div>
      </div>
    )
  }

  const passengers = (trip?.bookings || []).flatMap((b) => b.passengers.map((p) => ({ ...p, booking: b })))
  const boardedCount = passengers.filter((p) => p.boarded).length
  const open = trip?.status === 'scheduled'
  // Trips that already left are hidden, unless one is selected or nothing else is left today.
  const openTrips = trips.filter((t) => t.status === 'scheduled' || String(t.id) === tripId)
  const shownTrips = openTrips.length ? openTrips : trips

  return (
    <div className="page">
      <div className="mb-5 flex items-center justify-between">
        <div>
          <p className="text-sm text-muted">Conductor</p>
          <h1 className="text-2xl font-extrabold tracking-tight md:text-3xl">Boarding · {user.name.split(' ')[0]}</h1>
        </div>
      </div>

      <div className="chip-row mb-2" role="tablist" aria-label="Assigned trips">
        {shownTrips.map((t) => {
          const selected = String(t.id) === tripId
          return (
            <Chip
              key={t.id}
              shape="card"
              role="tab"
              aria-selected={selected}
              active={selected}
              // Keep the selected trip in view when the row is wider than the screen.
              ref={selected ? (el) => el?.scrollIntoView({ block: 'nearest', inline: 'nearest' }) : undefined}
              onClick={() => {
                setTicket(null)
                setResult('')
                setCheckError('')
                setParams({ trip: t.id })
              }}
            >
              <span className="block font-bold">
                {time(t.departure_at)} · {t.origin} → {t.destination}
              </span>
              <span className={`block text-xs ${selected ? 'text-white/90' : 'text-muted'}`}>
                {date(t.departure_at)} · {t.boarded}/{t.seats_sold} boarded
                {t.status !== 'scheduled' ? ` · ${t.status}` : ''}
              </span>
            </Chip>
          )
        })}
      </div>

      {!trip ? (
        <Loading />
      ) : (
        <div className="grid gap-6 lg:grid-cols-[1fr_1.1fr]">
          <div className="grid content-start gap-5">
            <div className="hero-gradient rounded-(--radius-card) p-5 text-white shadow-(--shadow-float)">
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-sm text-white/90">
                    {trip.plate_no} · {trip.bus_type}
                  </p>
                  <p className="text-xl font-extrabold">
                    {trip.origin} → {trip.destination}
                  </p>
                  <p className="text-sm text-white/90">
                    {date(trip.departure_at)}, {time(trip.departure_at)}
                  </p>
                </div>
                <StatusBadge status={trip.status} className="bg-white! text-ink!" />
              </div>
              <div className="mt-5 flex items-end justify-between">
                <p className="text-3xl font-extrabold">
                  {boardedCount}
                  <span className="text-base font-semibold text-white/90"> / {passengers.length} boarded</span>
                </p>
                {open && (
                  <Button variant="secondary" size="sm" onClick={() => setConfirmDepart(true)}>
                    Mark departed
                  </Button>
                )}
              </div>
            </div>

            {open && (
              <div className="card p-5">
                <h2 className="font-bold">Check a ticket</h2>
                <div className="mt-4">
                  {scanning ? (
                    <>
                      <QrScanner onScan={(text) => check(text)} />
                      <Button variant="secondary" className="mt-3 w-full" onClick={() => setScanning(false)}>
                        Stop camera
                      </Button>
                    </>
                  ) : (
                    <Button variant="dark" className="w-full" onClick={() => setScanning(true)}>
                      <CameraIcon size={18} /> Scan QR code
                    </Button>
                  )}
                </div>
                <form
                  className="mt-4 flex items-end gap-2"
                  onSubmit={(e) => {
                    e.preventDefault()
                    check()
                  }}
                >
                  <TextField
                    className="flex-1"
                    label="Or type the reference no."
                    placeholder="BT-XXXXXX"
                    icon={<MagnifierIcon size={18} />}
                    value={ref}
                    onChange={(e) => {
                      setRef(e.target.value)
                      setCheckError('')
                    }}
                  />
                  <Button type="submit" loading={busy && !ticket} className="h-12">
                    Check
                  </Button>
                </form>

                <div className="mt-4 grid gap-3">
                  {checkError && (
                    <div
                      className="nudge-in flex items-start gap-3 rounded-2xl bg-red-50 p-4 text-red-700"
                      role="alert"
                    >
                      <CloseCircleIcon size={24} className="shrink-0" />
                      <p className="text-sm font-semibold">{checkError}</p>
                    </div>
                  )}
                  <Notice tone="success">{result}</Notice>
                </div>

                {ticket && (
                  <div className="nudge-in mt-4 rounded-2xl border-2 border-emerald-200 bg-emerald-50/50 p-4">
                    <p className="flex items-center gap-2 font-bold text-emerald-800">
                      <CheckCircleIcon size={22} /> Valid ticket · {ticket.ref_no}
                    </p>
                    <ul className="mt-3 grid gap-2">
                      {waiting.map((p) => (
                        <li key={p.id} className="rounded-2xl bg-white p-3">
                          <div className="flex items-center justify-between gap-2">
                            <div>
                              <p className="font-semibold">{p.name}</p>
                              <p className="text-xs text-muted">
                                Seat {p.seat_no} · {DISCOUNTS[p.discount_type]} · {peso(p.fare)}
                              </p>
                            </div>
                            <span className="rounded-lg bg-brand-100 px-2.5 py-1 text-sm font-bold text-brand-800">
                              {p.seat_no}
                            </span>
                          </div>
                          {p.discount_type !== 'none' && (
                            <label className="mt-3 flex items-center gap-2 text-sm font-medium">
                              <input
                                type="checkbox"
                                className="size-5 accent-brand-600"
                                checked={Boolean(idShown[p.id])}
                                onChange={(e) => setIdShown((s) => ({ ...s, [p.id]: e.target.checked }))}
                              />
                              <UserIdIcon size={18} className="text-muted" /> Valid {DISCOUNTS[p.discount_type]} ID
                              shown
                            </label>
                          )}
                        </li>
                      ))}
                    </ul>
                    {toCollect > 0 && (
                      <Notice tone="warning" className="mt-3">
                        Collect {peso(toCollect)} fare difference before boarding (no valid ID).
                      </Notice>
                    )}
                    <div className="mt-4 flex gap-2">
                      <Button variant="secondary" onClick={() => setTicket(null)}>
                        Back
                      </Button>
                      <Button className="flex-1" loading={busy} onClick={board}>
                        Mark {waiting.length} boarded
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          <section className="card p-5" aria-labelledby="pax">
            <h2 id="pax" className="font-bold">
              Passenger list <span className="text-sm font-medium text-muted">· {passengers.length} seats sold</span>
            </h2>
            {passengers.length === 0 ? (
              <p className="py-10 text-center text-sm text-muted">No bookings on this trip yet.</p>
            ) : (
              <ul className="mt-4 divide-y divide-line">
                {passengers
                  .sort((a, b) => a.seat_no - b.seat_no)
                  .map((p) => (
                    <li key={p.id} className="flex items-center gap-3 py-3">
                      <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-mist text-sm font-bold">
                        {p.seat_no}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-semibold">{p.name}</p>
                        <p className="text-xs text-muted">
                          {p.booking.ref_no} · {DISCOUNTS[p.discount_type]}
                          {p.fare_diff_collected > 0 && ` · collected ${peso(p.fare_diff_collected)}`}
                        </p>
                      </div>
                      {p.boarded ? (
                        <span className="rounded-full bg-emerald-100 px-2.5 py-1 text-xs font-semibold text-emerald-800">
                          Boarded
                        </span>
                      ) : p.booking.status === 'reserved' ? (
                        <span className="rounded-full bg-amber-100 px-2.5 py-1 text-xs font-semibold text-amber-800">
                          Unpaid
                        </span>
                      ) : (
                        <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-600">
                          Waiting
                        </span>
                      )}
                    </li>
                  ))}
              </ul>
            )}
          </section>
        </div>
      )}

      <ConfirmModal
        open={confirmDepart}
        title="Mark this trip as departed?"
        confirmLabel="Mark departed"
        loading={busy}
        onConfirm={depart}
        onClose={() => setConfirmDepart(false)}
      >
        {passengers.length - boardedCount > 0
          ? `${passengers.length - boardedCount} passenger(s) have not boarded yet. `
          : 'Everyone on the list has boarded. '}
        After departure no more tickets can be checked for this trip, and unpaid reservations are cancelled.
      </ConfirmModal>
    </div>
  )
}
