// Figure C1 (search) and C2 steps (1)–(4) (seat map and seat hold)
import { Router } from 'express'
import { query, tx } from '../db.js'
import { optionalAuth, requireRole } from '../auth.js'
import {
  HttpError,
  HOLD_MINUTES,
  MAX_DAYS_AHEAD,
  MAX_SEATS_PER_BOOKING,
  addDays,
  isRealDate,
  manilaToday,
  manilaDayRange,
  numericId,
} from '../rules.js'

const router = Router()
router.param('id', numericId)

// Seats that are free right now: Available, or Held with an ended timer.
const FREE_SEAT = `(s.status = 'available' OR (s.status = 'held' AND s.held_until < now()))`

const TRIP_SELECT = `
  SELECT t.id, t.departure_at, t.status,
         r.id AS route_id, r.origin, r.destination, r.fare::float AS fare,
         b.id AS bus_id, b.plate_no, b.type AS bus_type, b.seats AS total_seats,
         (SELECT count(*)::int FROM trip_seats s WHERE s.trip_id = t.id AND ${FREE_SEAT}) AS seats_left
    FROM trips t
    JOIN routes r ON r.id = t.route_id
    JOIN buses b ON b.id = t.bus_id`

// Origins and destinations for the search form.
router.get('/locations', async (_req, res) => {
  const { rows } = await query(
    'SELECT origin, destination, fare::float AS fare FROM routes ORDER BY origin, destination',
  )
  res.json(rows)
})

// C1: (1) check fields → (2) save search → (3) find trips → (4) trip cards
router.get('/', optionalAuth, async (req, res) => {
  const origin = String(req.query.origin || '').trim()
  const destination = String(req.query.destination || '').trim()
  const date = String(req.query.date || '')
  const passengers = Number(req.query.passengers)

  const fields = {}
  if (!origin) fields.origin = 'Choose where you leave from.'
  if (!destination) fields.destination = 'Choose where you are going.'
  if (!date) fields.date = 'Choose a travel date.'
  if (!Number.isInteger(passengers) || passengers < 1) fields.passengers = 'Enter at least 1 passenger.'
  if (Object.keys(fields).length) throw new HttpError(400, 'Please fill in all fields.', fields)

  if (origin.toLowerCase() === destination.toLowerCase()) {
    throw new HttpError(400, 'Choose another destination.', { destination: 'Choose another destination.' })
  }
  const today = manilaToday()
  const lastDay = addDays(today, MAX_DAYS_AHEAD)
  if (!isRealDate(date) || date < today || date > lastDay) {
    throw new HttpError(400, 'Invalid travel date.', {
      date: `Pick a date from today up to ${MAX_DAYS_AHEAD} days ahead.`,
    })
  }
  if (passengers > MAX_SEATS_PER_BOOKING) {
    throw new HttpError(400, 'Too many passengers.', {
      passengers: `You can book up to ${MAX_SEATS_PER_BOOKING} seats at a time.`,
    })
  }

  await query(
    'INSERT INTO searches (user_id, origin, destination, travel_date, passengers) VALUES ($1, $2, $3, $4, $5)',
    [req.user?.id || null, origin, destination, date, passengers],
  )

  const findTrips = async (day) => {
    const [start, end] = manilaDayRange(day)
    const { rows } = await query(
      `${TRIP_SELECT}
        WHERE lower(r.origin) = lower($1) AND lower(r.destination) = lower($2)
          AND t.status = 'scheduled' AND t.departure_at > now()
          AND t.departure_at >= $3 AND t.departure_at < $4
        ORDER BY t.departure_at`,
      [origin, destination, start, end],
    )
    return rows.filter((t) => t.seats_left >= passengers)
  }

  const trips = await findTrips(date)
  let nearby = []
  if (!trips.length) {
    // "No trips found" → suggest nearby dates that do have seats.
    for (const offset of [-3, -2, -1, 1, 2, 3]) {
      const day = addDays(date, offset)
      if (day < today || day > lastDay) continue
      const found = await findTrips(day)
      if (found.length) nearby.push({ date: day, trips: found.length })
    }
  }
  res.json({ trips, nearby })
})

// C2 (1): load seat map
router.get('/:id', optionalAuth, async (req, res) => {
  const { rows } = await query(`${TRIP_SELECT} WHERE t.id = $1`, [req.params.id])
  const trip = rows[0]
  if (!trip) throw new HttpError(404, 'Trip not found.')
  const seats = await query(
    `SELECT s.seat_no, s.status, s.held_by, s.held_until FROM trip_seats s WHERE s.trip_id = $1 ORDER BY s.seat_no`,
    [trip.id],
  )
  const me = req.user?.id
  trip.seats = seats.rows.map((s) => {
    const heldActive = s.status === 'held' && new Date(s.held_until) > new Date()
    let status = s.status
    if (s.status === 'held' && !heldActive) status = 'available'
    if (heldActive && me && s.held_by === me) status = 'mine'
    if (s.status === 'boarded') status = 'booked'
    return { seat_no: s.seat_no, status }
  })
  res.json(trip)
})

// C2 (3)–(4): request seat hold → seats still free? → hold for 10 minutes
router.post('/:id/hold', requireRole('passenger'), async (req, res) => {
  const tripId = Number(req.params.id)
  const picked = Array.isArray(req.body?.seats) ? req.body.seats : []
  const seats = [...new Set(picked.map(Number))].filter(Number.isInteger)
  const passengers = Number(req.body?.passengers)
  if (seats.length > MAX_SEATS_PER_BOOKING) {
    throw new HttpError(400, `You can hold up to ${MAX_SEATS_PER_BOOKING} seats at a time.`)
  }
  if (!seats.length || seats.length !== passengers) {
    throw new HttpError(400, `Select ${passengers || 'the right number of'} seat${passengers > 1 ? 's' : ''}.`)
  }

  const result = await tx(async (q) => {
    const t = await q(`SELECT id, departure_at, status FROM trips WHERE id = $1`, [tripId])
    const trip = t.rows[0]
    if (!trip || trip.status !== 'scheduled' || new Date(trip.departure_at) <= new Date()) {
      throw new HttpError(409, 'This trip is no longer open for booking.')
    }
    // Picking seats again replaces this passenger's earlier hold on this trip,
    // including an online booking they started but did not pay for.
    await q(
      `UPDATE bookings SET status = 'cancelled', cancel_reason = 'Seats picked again', cancelled_at = now()
        WHERE trip_id = $1 AND user_id = $2 AND status = 'pending'`,
      [tripId, req.user.id],
    )
    await q(
      `UPDATE trip_seats SET status = 'available', held_by = NULL, held_until = NULL, booking_id = NULL
        WHERE trip_id = $1 AND held_by = $2 AND status = 'held'`,
      [tripId, req.user.id],
    )
    // One atomic update: only seats that are still free get held.
    const held = await q(
      `UPDATE trip_seats s
          SET status = 'held', held_by = $3, booking_id = NULL,
              held_until = now() + ($4 || ' minutes')::interval
        WHERE s.trip_id = $1 AND s.seat_no = ANY($2::int[]) AND ${FREE_SEAT}
        RETURNING s.seat_no, s.held_until`,
      [tripId, seats, req.user.id, String(HOLD_MINUTES)],
    )
    if (held.rows.length !== seats.length) {
      throw new HttpError(409, 'Seat just taken. Please pick other seats.')
    }
    return { seats, held_until: held.rows[0].held_until }
  })
  res.json(result)
})

export default router
