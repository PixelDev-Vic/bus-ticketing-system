// Figure C2 steps (5)–(8) (booking and payment) and Figure C3 (cancellation and refund)
import { Router } from 'express'
import { query, tx } from '../db.js'
import { requireRole } from '../auth.js'
import { loadBookings, loadBooking } from '../bookingData.js'
import { HttpError, DISCOUNT_TYPES, fareFor, refundFor, makeRefNo, numericId } from '../rules.js'

const router = Router()
router.param('id', numericId)
const PAYMENT_METHODS = ['gcash', 'card', 'counter']

// C2 (5)–(6): passenger details, discount, total, payment method
router.post('/', requireRole('passenger'), async (req, res) => {
  const tripId = Number(req.body?.tripId)
  const method = req.body?.paymentMethod
  const list = Array.isArray(req.body?.passengers) ? req.body.passengers : []

  const fields = {}
  if (!PAYMENT_METHODS.includes(method)) fields.paymentMethod = 'Choose how you will pay.'
  if (!list.length) fields.passengers = 'Add the passenger details.'
  list.forEach((p, i) => {
    if (String(p?.name || '').trim().length < 2) fields[`name_${i}`] = 'Enter the passenger name.'
    if (!DISCOUNT_TYPES.includes(p?.discount_type || 'none')) fields[`discount_${i}`] = 'Choose a fare type.'
  })
  if (Object.keys(fields).length) throw new HttpError(400, 'Please fix the highlighted fields.', fields)

  const seatNos = list.map((p) => Number(p.seat_no))

  const bookingId = await tx(async (q) => {
    const t = await q(
      `SELECT t.id, t.departure_at, t.status, r.fare FROM trips t JOIN routes r ON r.id = t.route_id WHERE t.id = $1`,
      [tripId],
    )
    const trip = t.rows[0]
    if (!trip || trip.status !== 'scheduled' || new Date(trip.departure_at) <= new Date()) {
      throw new HttpError(409, 'This trip is no longer open for booking.')
    }
    const held = await q(
      `SELECT seat_no FROM trip_seats
        WHERE trip_id = $1 AND held_by = $2 AND status = 'held' AND held_until > now()
          AND booking_id IS NULL AND seat_no = ANY($3::int[])`,
      [tripId, req.user.id, seatNos],
    )
    if (held.rows.length !== seatNos.length) {
      throw new HttpError(410, 'Your seat hold has ended. Please pick your seats again.')
    }
    if (method === 'counter' && new Date(trip.departure_at).getTime() - Date.now() < 60 * 60 * 1000) {
      throw new HttpError(400, 'Pay at terminal closes 1 hour before departure. Please pay online.', {
        paymentMethod: 'Pay at terminal is closed for this trip.',
      })
    }

    const passengers = list.map((p) => ({
      seat_no: Number(p.seat_no),
      name: String(p.name).trim(),
      discount_type: p.discount_type || 'none',
      base_fare: Number(trip.fare),
      fare: fareFor(trip.fare, p.discount_type),
    }))
    const total = passengers.reduce((sum, p) => sum + p.fare, 0)

    let ref
    do {
      ref = makeRefNo()
    } while ((await q('SELECT 1 FROM bookings WHERE ref_no = $1', [ref])).rows.length)

    const status = method === 'counter' ? 'reserved' : 'pending'
    const b = await q(
      `INSERT INTO bookings (ref_no, user_id, trip_id, status, payment_method, total)
       VALUES ($1, $2, $3, $4, $5, $6) RETURNING id`,
      [ref, req.user.id, tripId, status, method, total],
    )
    const id = b.rows[0].id
    for (const p of passengers) {
      await q(
        `INSERT INTO booking_passengers (booking_id, seat_no, name, discount_type, base_fare, fare)
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [id, p.seat_no, p.name, p.discount_type, p.base_fare, p.fare],
      )
    }
    if (status === 'reserved') {
      // Reserved: seats become Booked, pay at the counter.
      await q(
        `UPDATE trip_seats SET status = 'booked', held_until = NULL, booking_id = $3
          WHERE trip_id = $1 AND seat_no = ANY($2::int[])`,
        [tripId, seatNos, id],
      )
    } else {
      // Online: seats stay Held until paid or the timer ends.
      await q(`UPDATE trip_seats SET booking_id = $3 WHERE trip_id = $1 AND seat_no = ANY($2::int[])`, [
        tripId,
        seatNos,
        id,
      ])
    }
    return id
  })

  res.status(201).json(await loadBooking(bookingId))
})

// C2 (7): pay online before the timer ends → confirm booking
router.post('/:id/pay', requireRole('passenger'), async (req, res) => {
  const id = Number(req.params.id)
  const method = req.body?.method
  if (!['gcash', 'card'].includes(method)) throw new HttpError(400, 'Choose GCash or card.')

  await tx(async (q) => {
    const b = await q('SELECT * FROM bookings WHERE id = $1 AND user_id = $2 FOR UPDATE', [id, req.user.id])
    const booking = b.rows[0]
    if (!booking) throw new HttpError(404, 'Booking not found.')
    if (booking.status !== 'pending') throw new HttpError(409, 'This booking is not waiting for payment.')

    // Paid before timer ends? Every passenger must still have a seat held for this booking.
    // (After the timer, another passenger may already have taken a seat.)
    const held = await q(
      `SELECT
         (SELECT count(*)::int FROM trip_seats WHERE booking_id = $1 AND status = 'held' AND held_until > now()) AS seats,
         (SELECT count(*)::int FROM booking_passengers WHERE booking_id = $1) AS passengers`,
      [id],
    )
    if (held.rows[0].seats < held.rows[0].passengers) {
      await q(
        `UPDATE bookings SET status = 'cancelled', cancel_reason = 'Payment time ran out', cancelled_at = now() WHERE id = $1`,
        [id],
      )
      await q(
        `UPDATE trip_seats SET status = 'available', held_by = NULL, held_until = NULL, booking_id = NULL WHERE booking_id = $1`,
        [id],
      )
      return
    }
    if (req.body?.outcome === 'fail') return // simulated failed payment, timer keeps running

    await q(
      `UPDATE bookings SET status = 'paid', payment_method = $2, amount_paid = total, paid_at = now() WHERE id = $1`,
      [id, method],
    )
    await q(`UPDATE trip_seats SET status = 'booked', held_until = NULL WHERE booking_id = $1`, [id])
  })

  const booking = await loadBooking(id)
  if (booking.status === 'cancelled') {
    throw new HttpError(410, 'Time ran out. Your seats were released. Please pick seats again.')
  }
  if (booking.status === 'pending') {
    throw new HttpError(402, 'Payment did not go through. Try again before the timer ends.')
  }
  res.json(booking)
})

// C3 (1): My Bookings
router.get('/mine', requireRole('passenger'), async (req, res) => {
  res.json(await loadBookings('bk.user_id = $1', [req.user.id], 't.departure_at DESC'))
})

// C2 (8): e-ticket. Passengers see their own; admin sees any.
router.get('/:id', requireRole('passenger', 'admin'), async (req, res) => {
  const booking = await loadBooking(Number(req.params.id))
  if (!booking || (req.user.role === 'passenger' && booking.user_id !== req.user.id)) {
    throw new HttpError(404, 'Booking not found.')
  }
  res.json(booking)
})

// C3 (2)–(4): cancel, refund 80% if 24+ hours before departure
router.post('/:id/cancel', requireRole('passenger'), async (req, res) => {
  const id = Number(req.params.id)
  await tx(async (q) => {
    const b = await q(
      `SELECT bk.*, t.departure_at, t.status AS trip_status FROM bookings bk JOIN trips t ON t.id = bk.trip_id
        WHERE bk.id = $1 AND bk.user_id = $2 FOR UPDATE OF bk`,
      [id, req.user.id],
    )
    const booking = b.rows[0]
    if (!booking) throw new HttpError(404, 'Booking not found.')
    const boarded = await q('SELECT 1 FROM booking_passengers WHERE booking_id = $1 AND boarded', [id])
    const open = ['pending', 'reserved', 'paid'].includes(booking.status)
    if (
      !open ||
      booking.trip_status !== 'scheduled' ||
      new Date(booking.departure_at) <= new Date() ||
      boarded.rows.length
    ) {
      throw new HttpError(409, 'This booking cannot be cancelled. The trip has left or the ticket was used.')
    }

    const refund = booking.status === 'paid' ? refundFor(booking.amount_paid, booking.departure_at) : 0
    await q(
      `UPDATE bookings SET status = 'cancelled', cancel_reason = 'Cancelled by passenger', cancelled_at = now(),
              refund_amount = $2, refund_status = $3 WHERE id = $1`,
      [id, refund, refund > 0 ? 'pending' : 'none'],
    )
    await q(
      `UPDATE trip_seats SET status = 'available', held_by = NULL, held_until = NULL, booking_id = NULL WHERE booking_id = $1`,
      [id],
    )
  })
  res.json(await loadBooking(id))
})

// In-app notices (e.g. a trip cancelled by the admin)
router.get('/notifications/all', requireRole('passenger'), async (req, res) => {
  const { rows } = await query(
    'SELECT id, message, is_read, created_at FROM notifications WHERE user_id = $1 ORDER BY created_at DESC LIMIT 20',
    [req.user.id],
  )
  res.json(rows)
})

router.post('/notifications/read', requireRole('passenger'), async (req, res) => {
  await query('UPDATE notifications SET is_read = TRUE WHERE user_id = $1', [req.user.id])
  res.json({ ok: true })
})

export default router
