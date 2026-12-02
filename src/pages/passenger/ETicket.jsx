// Figure C2 step (8): e-ticket with QR code (the conductor scans it in Figure D2).
import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { QRCodeSVG } from 'qrcode.react'
import api, { readError } from '../../lib/api'
import PageHeader from '../../components/layout/PageHeader'
import Button from '../../components/ui/Button'
import { Loading, Notice, StatusBadge } from '../../components/ui/Feedback'
import { date, dateLong, dateTime, DISCOUNTS, PAYMENT, peso, time } from '../../lib/format'

export default function ETicket() {
  const { bookingId } = useParams()
  const [booking, setBooking] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    api
      .get(`/bookings/${bookingId}`)
      .then((r) => setBooking(r.data))
      .catch((err) => setError(readError(err).message))
  }, [bookingId])

  if (error)
    return (
      <div className="page">
        <Notice tone="error">{error}</Notice>
      </div>
    )
  if (!booking)
    return (
      <div className="page">
        <Loading label="Loading your e-ticket…" />
      </div>
    )

  const payBy = new Date(new Date(booking.departure_at).getTime() - 60 * 60 * 1000)
  const usable = booking.status === 'paid' || booking.status === 'reserved'

  return (
    <div className="page max-w-3xl!">
      <PageHeader title="E-ticket" back="/my-bookings" />

      {booking.status === 'paid' && (
        <Notice tone="success" className="mb-5">
          Booking confirmed. Show this QR code to the conductor at the terminal.
        </Notice>
      )}
      {booking.status === 'reserved' && (
        <Notice tone="warning" className="mb-5">
          Seats reserved. Pay {peso(booking.total)} at the Tanza terminal counter before {dateTime(payBy)}, or this
          booking cancels itself.
        </Notice>
      )}

      <article className="ticket-in card overflow-hidden">
        <div className="hero-gradient p-6 text-white sm:p-8">
          <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
            <div>
              <p className="text-sm text-white/90">Reference no.</p>
              <p className="text-2xl font-extrabold tracking-wider whitespace-nowrap">{booking.ref_no}</p>
            </div>
            <StatusBadge status={booking.status} className="bg-white! text-ink!" />
          </div>
          <div className="mt-8 flex items-center gap-4">
            <div>
              <p className="text-2xl font-extrabold whitespace-nowrap sm:text-3xl">{time(booking.departure_at)}</p>
              <p className="text-sm text-white/90">{booking.origin}</p>
            </div>
            <div className="flex flex-1 items-center gap-2" aria-hidden="true">
              <span className="size-2.5 rounded-full border-2 border-white" />
              <span className="h-0.5 flex-1 bg-[repeating-linear-gradient(90deg,white_0_6px,transparent_6px_11px)] opacity-70" />
              <span className="size-2.5 rounded-full bg-white" />
            </div>
            <div className="text-right">
              <p className="text-xl font-extrabold">{booking.destination}</p>
              <p className="text-sm text-white/90">
                <span className="sm:hidden">{date(booking.departure_at)}</span>
                <span className="hidden sm:inline">{dateLong(booking.departure_at)}</span>
              </p>
            </div>
          </div>
        </div>

        <div className="relative">
          <span className="absolute top-0 -left-4 size-8 -translate-y-1/2 rounded-full bg-mist" />
          <span className="absolute top-0 -right-4 size-8 -translate-y-1/2 rounded-full bg-mist" />
        </div>

        <div className="grid gap-8 p-6 sm:grid-cols-[1fr_auto] sm:p-8">
          <div>
            <div className="flex flex-wrap gap-2">
              <span className="tag">{booking.bus_type}</span>
              <span className="tag">{booking.plate_no}</span>
              <span className="tag">{PAYMENT[booking.payment_method]}</span>
            </div>
            <h2 className="mt-6 text-sm font-bold text-muted">Passengers</h2>
            <ul className="mt-3 divide-y divide-line">
              {booking.passengers.map((p) => (
                <li key={p.id} className="flex items-center justify-between gap-3 py-3">
                  <div>
                    <p className="font-semibold">{p.name}</p>
                    <p className="text-xs text-muted">
                      {DISCOUNTS[p.discount_type]}
                      {p.discount_type !== 'none' && ' · bring your ID'}
                      {p.boarded && ' · Boarded'}
                    </p>
                  </div>
                  <div className="text-right">
                    <span className="rounded-lg bg-brand-100 px-2.5 py-1 text-sm font-bold text-brand-800">
                      Seat {p.seat_no}
                    </span>
                    <p className="mt-1 text-xs text-muted">{peso(p.fare)}</p>
                  </div>
                </li>
              ))}
            </ul>
            <div className="mt-2 flex items-center justify-between border-t border-line pt-4">
              <span className="font-bold">{booking.status === 'reserved' ? 'To pay at counter' : 'Total paid'}</span>
              <span className="text-xl font-extrabold text-brand-700">{peso(booking.total)}</span>
            </div>
            {booking.status === 'cancelled' && (
              <Notice tone="info" className="mt-4">
                {booking.cancel_reason}.{' '}
                {booking.refund_amount > 0
                  ? `Refund of ${peso(booking.refund_amount)}: ${booking.refund_status === 'released' ? 'released' : 'waiting for the terminal office to release it'}.`
                  : 'No refund.'}
              </Notice>
            )}
          </div>

          <div className="ticket-in-late flex flex-col items-center justify-start gap-3">
            <div
              className={`rounded-2xl border-2 border-dashed border-brand-200 bg-white p-4 ${usable ? '' : 'opacity-30 grayscale'}`}
            >
              <QRCodeSVG
                value={booking.ref_no}
                size={176}
                fgColor="#0b2559"
                level="M"
                role="img"
                title={`QR code for ticket ${booking.ref_no}`}
                aria-label={`QR code for ticket ${booking.ref_no}`}
              />
            </div>
            <p className="max-w-44 text-center text-xs text-muted">
              {usable ? 'The conductor scans this code before you board.' : 'This ticket can no longer be used.'}
            </p>
          </div>
        </div>
      </article>

      <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:justify-end">
        <Button variant="secondary" to="/">
          Book another trip
        </Button>
        <Button to="/my-bookings">Go to My Bookings</Button>
      </div>
    </div>
  )
}
