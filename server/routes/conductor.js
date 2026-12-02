// Figure D2. Conductor boarding flow. Conductor only, and only their own trips.
import { Router } from 'express'
import { query, tx } from '../db.js'
import { requireRole } from '../auth.js'
import { loadBookings } from '../bookingData.js'
import { HttpError, manilaToday, manilaDayRange, addDays, numericId } from '../rules.js'

const router = Router()
router.param('id', numericId)
router.use(requireRole('conductor'))

async function ownTrip(tripId, conductorId) {
  const { rows } = await query(
    `SELECT t.id, t.departure_at, t.status, r.origin, r.destination, b.plate_no, b.type AS bus_type, b.seats
       FROM trips t JOIN routes r ON r.id = t.route_id JOIN buses b ON b.id = t.bus_id
      WHERE t.id = $1 AND t.conductor_id = $2`,
    [tripId, conductorId],
  )
  if (!rows[0]) throw new HttpError(404, 'This trip is not assigned to you.')
  return rows[0]
}

// (1) Today's assigned trips (plus tomorrow, so the page is never empty late at night)
router.get('/trips', async (req, res) => {
  const [start] = manilaDayRange(manilaToday())
  const [, end] = manilaDayRange(addDays(manilaToday(), 1))
  const { rows } = await query(
    `SELECT t.id, t.departure_at, t.status, r.origin, r.destination, b.plate_no, b.type AS bus_type, b.seats,
            (SELECT count(*)::int FROM trip_seats s WHERE s.trip_id = t.id AND s.status IN ('booked', 'boarded')) AS seats_sold,
            (SELECT count(*)::int FROM trip_seats s WHERE s.trip_id = t.id AND s.status = 'boarded') AS boarded
       FROM trips t JOIN routes r ON r.id = t.route_id JOIN buses b ON b.id = t.bus_id
      WHERE t.conductor_id = $1 AND t.departure_at >= $2 AND t.departure_at < $3 AND t.status <> 'cancelled'
      ORDER BY t.departure_at`,
    [req.user.id, start, end],
  )
  res.json(rows)
})

// (2) Load passenger list
router.get('/trips/:id', async (req, res) => {
  const trip = await ownTrip(Number(req.params.id), req.user.id)
  trip.bookings = await loadBookings(
    `bk.trip_id = $1 AND bk.status IN ('reserved', 'paid', 'completed')`,
    [trip.id],
    'bk.ref_no',
  )
  res.json(trip)
})

// (3) Scan QR or type reference no. → ticket found and for this trip? → paid and not yet boarded?
router.post('/trips/:id/verify', async (req, res) => {
  const trip = await ownTrip(Number(req.params.id), req.user.id)
  const ref = String(req.body?.ref || '')
    .trim()
    .toUpperCase()
  if (!ref) throw new HttpError(400, 'Scan the QR code or type the reference no.')
  if (trip.status !== 'scheduled') throw new HttpError(409, 'This trip has already departed.')

  const [booking] = await loadBookings('bk.ref_no = $1', [ref])
  if (!booking || booking.trip_id !== trip.id) {
    throw new HttpError(404, 'Invalid ticket. It was not found for this trip.')
  }
  if (booking.status === 'reserved')
    throw new HttpError(409, 'Ticket not usable: not paid yet. Send the passenger to the counter.')
  if (booking.status !== 'paid') throw new HttpError(409, `Ticket not usable: booking is ${booking.status}.`)
  if (booking.passengers.every((p) => p.boarded)) throw new HttpError(409, 'Ticket not usable: already boarded.')
  res.json(booking)
})

// Discounted fare? → valid ID shown? → collect fare difference → (4) mark Boarded
router.post('/trips/:id/board', async (req, res) => {
  const trip = await ownTrip(Number(req.params.id), req.user.id)
  if (trip.status !== 'scheduled') throw new HttpError(409, 'This trip has already departed.')
  const ref = String(req.body?.ref || '')
    .trim()
    .toUpperCase()
  const idChecks = req.body?.idShown || {} // { passengerId: true/false }

  const result = await tx(async (q) => {
    const b = await q(`SELECT * FROM bookings WHERE ref_no = $1 AND trip_id = $2 FOR UPDATE`, [ref, trip.id])
    const booking = b.rows[0]
    if (!booking || booking.status !== 'paid') throw new HttpError(409, 'Ticket not usable.')
    const pax = await q('SELECT * FROM booking_passengers WHERE booking_id = $1 AND NOT boarded', [booking.id])
    if (!pax.rows.length) throw new HttpError(409, 'Ticket not usable: already boarded.')

    let collected = 0
    for (const p of pax.rows) {
      let diff = 0
      if (p.discount_type !== 'none' && idChecks[p.id] !== true) {
        diff = Number(p.base_fare) - Number(p.fare)
        collected += diff
      }
      await q(
        'UPDATE booking_passengers SET boarded = TRUE, boarded_at = now(), fare_diff_collected = $2 WHERE id = $1',
        [p.id, diff],
      )
      await q(`UPDATE trip_seats SET status = 'boarded' WHERE trip_id = $1 AND seat_no = $2`, [trip.id, p.seat_no])
    }
    return { boarded: pax.rows.length, collected: Math.round(collected * 100) / 100 }
  })
  res.json(result)
})

// (5) Mark trip Departed
router.post('/trips/:id/depart', async (req, res) => {
  const trip = await ownTrip(Number(req.params.id), req.user.id)
  if (trip.status !== 'scheduled') throw new HttpError(409, 'This trip has already departed.')
  await tx(async (q) => {
    await q(`UPDATE trips SET status = 'departed' WHERE id = $1`, [trip.id])
    await q(`UPDATE bookings SET status = 'completed' WHERE trip_id = $1 AND status = 'paid'`, [trip.id])
    await q(
      `UPDATE bookings SET status = 'cancelled', cancel_reason = 'Not paid before departure', cancelled_at = now()
        WHERE trip_id = $1 AND status IN ('reserved', 'pending')`,
      [trip.id],
    )
  })
  res.json({ ok: true })
})

export default router
