// Figure C2 steps (5)–(7): names and discount per seat → total → payment method → pay before the timer ends.
import { useEffect, useMemo, useRef, useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import api, { readError } from '../../lib/api'
import { useAuthStore } from '../../store/authStore'
import { useBookingStore } from '../../store/bookingStore'
import PageHeader from '../../components/layout/PageHeader'
import Countdown from '../../components/ui/Countdown'
import Button from '../../components/ui/Button'
import { ConfirmModal } from '../../components/ui/Modal'
import { SelectField, TextField } from '../../components/ui/Field'
import { Loading, Notice } from '../../components/ui/Feedback'
import { BuildingsIcon, CardIcon, SmartphoneIcon } from '../../components/icons'
import { date, dateLong, DISCOUNTS, PAYMENT, peso, time } from '../../lib/format'
import { fareFor } from '../../../shared/fares'

const METHODS = [
  { id: 'gcash', icon: SmartphoneIcon, text: 'Pay now with your GCash wallet' },
  { id: 'card', icon: CardIcon, text: 'Pay now with a debit or credit card' },
  { id: 'counter', icon: BuildingsIcon, text: 'Reserve now, pay at the Tanza counter up to 1 hour before departure' },
]

export default function Checkout() {
  const navigate = useNavigate()
  const user = useAuthStore((s) => s.user)
  const { trip, seats, heldUntil, bookingId } = useBookingStore()
  const setBooking = useBookingStore((s) => s.setBooking)
  const clearHold = useBookingStore((s) => s.clearHold)
  const finish = useBookingStore((s) => s.finish)

  const sortedSeats = useMemo(() => [...seats].sort((a, b) => a - b), [seats])
  const [passengers, setPassengers] = useState(() =>
    sortedSeats.map((seat_no, i) => ({ seat_no, name: i === 0 ? user?.name || '' : '', discount_type: 'none' })),
  )
  const [method, setMethod] = useState('gcash')
  const [errors, setErrors] = useState({})
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const [booking, setBookingData] = useState(null)
  const [expired, setExpired] = useState(false)
  const [confirmRelease, setConfirmRelease] = useState(false)
  const leaving = useRef(false)

  // Open the e-ticket, then clear the finished booking. The flag stops the guard below
  // from sending the passenger to Home when the booking data is cleared.
  const goToTicket = (bookingId) => {
    leaving.current = true
    navigate(`/tickets/${bookingId}`, { replace: true })
    finish()
  }

  // A booking waiting for payment (e.g. after a refresh) goes straight to the payment step.
  useEffect(() => {
    if (!bookingId) return
    api
      .get(`/bookings/${bookingId}`)
      .then(({ data }) => {
        if (data.status === 'pending') setBookingData(data)
        else navigate(`/tickets/${data.id}`, { replace: true })
      })
      .catch(() => setBooking(null))
  }, [bookingId, navigate, setBooking])

  if (leaving.current) return null
  if (!trip || !seats.length || !heldUntil) return <Navigate to={trip ? `/trips/${trip.id}/seats` : '/'} replace />

  const minutesToDeparture = (new Date(trip.departure_at) - new Date()) / 60000
  const counterClosed = minutesToDeparture < 60
  const total = passengers.reduce((sum, p) => sum + fareFor(trip.fare, p.discount_type), 0)

  const updatePassenger = (i, key) => (e) => {
    const value = e.target.value
    setPassengers((list) => list.map((p, j) => (j === i ? { ...p, [key]: value } : p)))
    setErrors((er) => ({ ...er, [`${key === 'name' ? 'name' : 'discount'}_${i}`]: undefined }))
  }

  const timeRanOut = () => {
    setExpired(true)
  }

  const backToSeats = () => {
    clearHold()
    navigate(`/trips/${trip.id}/seats`, { replace: true })
  }

  // (5)–(6): save passenger details and payment method
  const placeBooking = async (e) => {
    e.preventDefault()
    const problems = {}
    passengers.forEach((p, i) => {
      if (p.name.trim().length < 2) problems[`name_${i}`] = 'Enter the passenger name.'
    })
    if (method === 'counter' && counterClosed) problems.paymentMethod = 'Pay at terminal is closed for this trip.'
    if (Object.keys(problems).length) {
      setErrors(problems)
      return
    }
    setBusy(true)
    setMessage('')
    try {
      const { data } = await api.post('/bookings', { tripId: trip.id, paymentMethod: method, passengers })
      if (data.status === 'reserved') {
        goToTicket(data.id)
        return
      }
      setBooking(data.id)
      setBookingData(data)
    } catch (err) {
      const { message: msg, fields, status } = readError(err)
      if (status === 410) {
        setExpired(true)
        return
      }
      setErrors(fields)
      setMessage(msg)
    } finally {
      setBusy(false)
    }
  }

  // (7): simulated GCash / card payment — paid before timer ends?
  const pay = async (outcome) => {
    setBusy(true)
    setMessage('')
    try {
      const { data } = await api.post(`/bookings/${booking.id}/pay`, { method: booking.payment_method, outcome })
      goToTicket(data.id)
    } catch (err) {
      const { message: msg, status } = readError(err)
      if (status === 410) setExpired(true)
      else setMessage(msg)
    } finally {
      setBusy(false)
    }
  }

  const releaseSeats = async () => {
    setBusy(true)
    try {
      await api.post(`/bookings/${booking.id}/cancel`)
    } catch {
      // The hold may have ended already; either way the seats are free again.
    }
    setBusy(false)
    backToSeats()
  }

  if (bookingId && !booking && !expired)
    return (
      <div className="page">
        <Loading />
      </div>
    )

  return (
    <div className="page">
      <PageHeader
        title={booking ? 'Pay for your booking' : 'Passenger details'}
        subtitle={
          <>
            {trip.origin} → {trip.destination} · <span className="sm:hidden">{date(trip.departure_at)}</span>
            <span className="hidden sm:inline">{dateLong(trip.departure_at)}</span>, {time(trip.departure_at)}
          </>
        }
        back={booking ? undefined : `/trips/${trip.id}/seats`}
        actions={{ desktop: <Countdown until={heldUntil} onExpire={timeRanOut} />, mobile: null }}
      />
      <div className="mb-5 flex justify-center md:hidden">
        <Countdown until={heldUntil} onExpire={timeRanOut} />
      </div>

      <div className="grid gap-6 md:grid-cols-[1fr_360px] md:items-start">
        {!booking ? (
          <form id="checkout" onSubmit={placeBooking} noValidate className="grid gap-5">
            <div className="card p-6 sm:p-8">
              <h2 className="text-lg font-bold">Who is travelling?</h2>
              <p className="mt-1 text-sm text-muted">
                Enter a name for each seat. Student, Senior citizen and PWD fares are 20% off.
              </p>
              <div className="mt-5 grid gap-4">
                {passengers.map((p, i) => (
                  <div
                    key={p.seat_no}
                    className="grid gap-3 rounded-2xl bg-mist p-4 sm:grid-cols-[80px_1fr_200px] sm:items-start"
                  >
                    <div className="flex items-center gap-2 sm:flex-col sm:items-start sm:pt-7">
                      <span className="rounded-lg bg-ink px-2.5 py-1 text-xs font-bold text-white">
                        Seat {p.seat_no}
                      </span>
                      <span className="text-sm font-bold text-brand-700 sm:hidden">
                        {peso(fareFor(trip.fare, p.discount_type))}
                      </span>
                    </div>
                    <TextField
                      label="Passenger name"
                      value={p.name}
                      onChange={updatePassenger(i, 'name')}
                      error={errors[`name_${i}`]}
                    />
                    <SelectField
                      label="Fare type"
                      value={p.discount_type}
                      onChange={updatePassenger(i, 'discount_type')}
                      error={errors[`discount_${i}`]}
                    >
                      {Object.entries(DISCOUNTS).map(([value, label]) => (
                        <option key={value} value={value}>
                          {label}
                          {value !== 'none' ? ' (−20%)' : ''}
                        </option>
                      ))}
                    </SelectField>
                  </div>
                ))}
              </div>
              {passengers.some((p) => p.discount_type !== 'none') && (
                <Notice tone="warning" className="mt-4">
                  Bring a valid ID. Without it, the conductor collects the fare difference at boarding.
                </Notice>
              )}
            </div>

            <div className="card p-6 sm:p-8">
              <h2 className="text-lg font-bold">How will you pay?</h2>
              <div className="mt-4 grid gap-3" role="radiogroup" aria-label="Payment method">
                {METHODS.map((m) => {
                  const disabled = m.id === 'counter' && counterClosed
                  const active = method === m.id
                  return (
                    <button
                      type="button"
                      key={m.id}
                      role="radio"
                      aria-checked={active}
                      disabled={disabled}
                      onClick={() => {
                        setMethod(m.id)
                        setErrors((er) => ({ ...er, paymentMethod: undefined }))
                      }}
                      className={`press flex items-center gap-4 rounded-2xl border-2 p-4 text-left disabled:opacity-50 ${
                        active ? 'border-brand-500 bg-brand-50' : 'border-line bg-white hover:border-brand-200'
                      }`}
                    >
                      <span
                        className={`grid size-11 shrink-0 place-items-center rounded-2xl ${active ? 'bg-brand-500 text-white' : 'bg-mist text-brand-600'}`}
                      >
                        <m.icon size={22} />
                      </span>
                      <span>
                        <span className="block font-bold">{PAYMENT[m.id]}</span>
                        <span className="block text-sm text-muted">
                          {disabled ? 'Closed — this trip leaves in less than 1 hour.' : m.text}
                        </span>
                      </span>
                    </button>
                  )
                })}
              </div>
              {errors.paymentMethod && <p className="mt-2 text-sm font-medium text-red-600">{errors.paymentMethod}</p>}
            </div>
          </form>
        ) : (
          <div className="card p-6 sm:p-8">
            <span className="rounded-full bg-brand-100 px-3 py-1 text-xs font-bold text-brand-800">
              Simulated payment · no real money
            </span>
            <h2 className="mt-4 text-xl font-bold">{PAYMENT[booking.payment_method]} checkout</h2>
            <p className="mt-1 text-sm text-muted">
              Reference no. <span className="font-bold text-ink">{booking.ref_no}</span>. Pay before the timer ends or
              your seats are released.
            </p>
            <div className="my-6 rounded-2xl bg-mist p-5 text-center">
              <p className="text-sm text-muted">Amount to pay</p>
              <p className="text-4xl font-extrabold tracking-tight text-brand-700">{peso(booking.total)}</p>
            </div>
            <Notice tone="error" className="mb-4">
              {message}
            </Notice>
            <div className="grid gap-3 sm:grid-cols-2">
              <Button size="lg" loading={busy} onClick={() => pay('success')}>
                Pay {peso(booking.total)}
              </Button>
              <Button size="lg" variant="secondary" disabled={busy} onClick={() => pay('fail')}>
                Simulate failed payment
              </Button>
            </div>
            <button
              onClick={() => setConfirmRelease(true)}
              className="mt-5 w-full text-center text-sm font-semibold text-red-600 hover:underline"
            >
              Cancel and release my seats
            </button>
          </div>
        )}

        <aside className="md:sticky md:top-28">
          <div className="card p-5">
            <h2 className="font-bold">Fare summary</h2>
            <ul className="mt-4 space-y-2.5 text-sm">
              {(booking?.passengers || passengers).map((p) => (
                <li key={p.seat_no} className="flex justify-between gap-3">
                  <span className="text-muted">
                    Seat {p.seat_no} · {DISCOUNTS[p.discount_type]}
                  </span>
                  <span className="font-semibold">{peso(p.fare ?? fareFor(trip.fare, p.discount_type))}</span>
                </li>
              ))}
            </ul>
            <div className="mt-4 flex items-center justify-between border-t border-line pt-4">
              <span className="font-bold">Total</span>
              <span className="text-2xl font-extrabold text-brand-700">{peso(booking?.total ?? total)}</span>
            </div>
            {!booking && (
              <>
                <Notice tone="error" className="mt-4">
                  {message}
                </Notice>
                <Button type="submit" form="checkout" size="lg" loading={busy} className="mt-4 w-full">
                  {method === 'counter' ? 'Reserve seats' : 'Continue to payment'}
                </Button>
              </>
            )}
          </div>
        </aside>
      </div>

      <ConfirmModal
        open={expired}
        title="Time ran out"
        confirmLabel="Pick seats again"
        cancelLabel="Go to Home"
        onConfirm={backToSeats}
        onClose={() => {
          clearHold()
          navigate('/')
        }}
      >
        Your 10-minute seat hold ended before payment, so the seats were released for other passengers. Nothing was
        charged.
      </ConfirmModal>

      <ConfirmModal
        open={confirmRelease}
        title="Cancel this booking?"
        tone="danger"
        confirmLabel="Release seats"
        cancelLabel="Keep paying"
        loading={busy}
        onConfirm={releaseSeats}
        onClose={() => setConfirmRelease(false)}
      >
        The seats go back on sale and this booking ends. You have not been charged.
      </ConfirmModal>
    </div>
  )
}
