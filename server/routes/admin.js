// Figures D1, D1-a and D1-b. Admin only.
import { Router } from 'express'
import bcrypt from 'bcryptjs'
import { query, tx } from '../db.js'
import { requireRole } from '../auth.js'
import { loadBookings, loadBooking } from '../bookingData.js'
import { validateAccount, validateBus, validateRoute, validateTrip } from '../validate.js'
import { HttpError, CONFLICT_HOURS, manilaToday, manilaDayRange, numericId } from '../rules.js'

const router = Router()
router.param('id', numericId)
router.use(requireRole('admin'))

const fail = (fields) => {
  throw new HttpError(400, 'Please fix the highlighted fields.', fields)
}

// ---------- D1: dashboard ----------
router.get('/stats', async (_req, res) => {
  const [start, end] = manilaDayRange(manilaToday())
  const trips = await query(
    `SELECT t.id, t.departure_at, t.status, r.origin, r.destination, b.plate_no, b.type AS bus_type, b.seats,
            u.name AS conductor_name,
            (SELECT count(*)::int FROM trip_seats s WHERE s.trip_id = t.id AND s.status IN ('booked', 'boarded')) AS seats_sold
       FROM trips t JOIN routes r ON r.id = t.route_id JOIN buses b ON b.id = t.bus_id JOIN users u ON u.id = t.conductor_id
      WHERE t.departure_at >= $1 AND t.departure_at < $2
      ORDER BY t.departure_at`,
    [start, end],
  )
  const sales = await query(
    `SELECT coalesce(sum(amount_paid), 0)::float AS total FROM bookings WHERE paid_at >= $1 AND paid_at < $2`,
    [start, end],
  )
  const pending = await query(
    `SELECT
       (SELECT count(*)::int FROM bookings WHERE status = 'reserved') AS reservations,
       (SELECT count(*)::int FROM bookings WHERE refund_status = 'pending') AS refunds`,
  )
  res.json({
    trips: trips.rows,
    seatsSold: trips.rows.reduce((n, t) => n + t.seats_sold, 0),
    sales: sales.rows[0].total,
    reservations: pending.rows[0].reservations,
    refunds: pending.rows[0].refunds,
  })
})

// ---------- D1-a: buses ----------
router.get('/buses', async (_req, res) => {
  const { rows } = await query(
    `SELECT b.*, (SELECT count(*)::int FROM trips t WHERE t.bus_id = b.id AND t.status = 'scheduled' AND t.departure_at > now()) AS upcoming_trips
       FROM buses b ORDER BY b.plate_no`,
  )
  res.json(rows)
})

async function saveBus(req, res, id) {
  const { data, fields } = validateBus(req.body)
  if (fields) fail(fields)
  const dup = await query('SELECT 1 FROM buses WHERE plate_no = $1 AND id <> $2', [data.plate_no, id || 0])
  if (dup.rows.length) fail({ plate_no: 'This plate number is already registered.' })
  if (id) {
    // Trips copy the seat list when created, so the seat count cannot change under upcoming trips.
    const current = await query(
      `SELECT b.seats,
              (SELECT count(*)::int FROM trips t WHERE t.bus_id = b.id AND t.status = 'scheduled' AND t.departure_at > now()) AS upcoming
         FROM buses b WHERE b.id = $1`,
      [id],
    )
    const bus = current.rows[0]
    if (bus && bus.seats !== data.seats && bus.upcoming > 0) {
      fail({ seats: `This bus has ${bus.upcoming} upcoming trip(s), so its seat count cannot change.` })
    }
  }
  const { rows } = id
    ? await query('UPDATE buses SET plate_no = $2, type = $3, seats = $4 WHERE id = $1 RETURNING *', [
        id,
        data.plate_no,
        data.type,
        data.seats,
      ])
    : await query('INSERT INTO buses (plate_no, type, seats) VALUES ($1, $2, $3) RETURNING *', [
        data.plate_no,
        data.type,
        data.seats,
      ])
  if (!rows[0]) throw new HttpError(404, 'Bus not found.')
  res.status(id ? 200 : 201).json(rows[0])
}
router.post('/buses', (req, res) => saveBus(req, res))
router.put('/buses/:id', (req, res) => saveBus(req, res, Number(req.params.id)))

router.delete('/buses/:id', async (req, res) => {
  const used = await query('SELECT count(*)::int AS n FROM trips WHERE bus_id = $1', [req.params.id])
  if (used.rows[0].n) {
    throw new HttpError(409, `This bus is used by ${used.rows[0].n} trip(s), so it cannot be deleted.`)
  }
  await query('DELETE FROM buses WHERE id = $1', [req.params.id])
  res.json({ ok: true })
})

// ---------- D1-a: routes and fares ----------
router.get('/routes', async (_req, res) => {
  const { rows } = await query(
    `SELECT r.id, r.origin, r.destination, r.fare::float AS fare,
            (SELECT count(*)::int FROM trips t WHERE t.route_id = r.id AND t.status = 'scheduled' AND t.departure_at > now()) AS upcoming_trips
       FROM routes r ORDER BY r.origin, r.destination`,
  )
  res.json(rows)
})

async function saveRoute(req, res, id) {
  const { data, fields } = validateRoute(req.body)
  if (fields) fail(fields)
  const dup = await query(
    'SELECT 1 FROM routes WHERE lower(origin) = lower($1) AND lower(destination) = lower($2) AND id <> $3',
    [data.origin, data.destination, id || 0],
  )
  if (dup.rows.length) fail({ destination: 'This route already exists.' })
  const { rows } = id
    ? await query('UPDATE routes SET origin = $2, destination = $3, fare = $4 WHERE id = $1 RETURNING id', [
        id,
        data.origin,
        data.destination,
        data.fare,
      ])
    : await query('INSERT INTO routes (origin, destination, fare) VALUES ($1, $2, $3) RETURNING id', [
        data.origin,
        data.destination,
        data.fare,
      ])
  if (!rows[0]) throw new HttpError(404, 'Route not found.')
  res.status(id ? 200 : 201).json({ id: rows[0].id, ...data })
}
router.post('/routes', (req, res) => saveRoute(req, res))
router.put('/routes/:id', (req, res) => saveRoute(req, res, Number(req.params.id)))

router.delete('/routes/:id', async (req, res) => {
  const used = await query('SELECT count(*)::int AS n FROM trips WHERE route_id = $1', [req.params.id])
  if (used.rows[0].n) {
    throw new HttpError(409, `This route is used by ${used.rows[0].n} trip(s), so it cannot be deleted.`)
  }
  await query('DELETE FROM routes WHERE id = $1', [req.params.id])
  res.json({ ok: true })
})

// ---------- D1-a: trip schedules ----------
router.get('/trips', async (req, res) => {
  const scope = req.query.scope === 'past' ? `t.departure_at <= now()` : `t.departure_at > now()`
  const { rows } = await query(
    `SELECT t.id, t.departure_at, t.status, t.route_id, t.bus_id, t.conductor_id,
            r.origin, r.destination, r.fare::float AS fare, b.plate_no, b.type AS bus_type, b.seats,
            u.name AS conductor_name,
            (SELECT count(*)::int FROM trip_seats s WHERE s.trip_id = t.id AND s.status IN ('booked', 'boarded')) AS seats_sold,
            (SELECT count(*)::int FROM bookings bk WHERE bk.trip_id = t.id AND bk.status <> 'cancelled') AS bookings
       FROM trips t JOIN routes r ON r.id = t.route_id JOIN buses b ON b.id = t.bus_id JOIN users u ON u.id = t.conductor_id
      WHERE ${scope}
      ORDER BY t.departure_at ${req.query.scope === 'past' ? 'DESC' : 'ASC'}
      LIMIT 200`,
  )
  res.json(rows)
})

// Choices for the trip form
router.get('/trip-options', async (_req, res) => {
  const [routes, buses, conductors] = await Promise.all([
    query('SELECT id, origin, destination, fare::float AS fare FROM routes ORDER BY origin, destination'),
    query('SELECT id, plate_no, type, seats FROM buses ORDER BY plate_no'),
    query(`SELECT id, name FROM users WHERE role = 'conductor' AND active ORDER BY name`),
  ])
  res.json({ routes: routes.rows, buses: buses.rows, conductors: conductors.rows })
})

async function saveTrip(req, res, id) {
  const { data, fields } = validateTrip(req.body)
  if (fields) fail(fields)

  const trip = await tx(async (q) => {
    const route = await q('SELECT id FROM routes WHERE id = $1', [data.route_id])
    const bus = await q('SELECT id, seats FROM buses WHERE id = $1', [data.bus_id])
    const conductor = await q(`SELECT id FROM users WHERE id = $1 AND role = 'conductor' AND active`, [
      data.conductor_id,
    ])
    const bad = {}
    if (!route.rows[0]) bad.route_id = 'Choose an existing route.'
    if (!bus.rows[0]) bad.bus_id = 'Choose an existing bus.'
    if (!conductor.rows[0]) bad.conductor_id = 'Choose an active conductor.'
    if (Object.keys(bad).length) fail(bad)

    // Bus and conductor free at that time?
    const conflicts = await q(
      `SELECT bus_id, conductor_id FROM trips
        WHERE status = 'scheduled' AND id <> $4
          AND departure_at BETWEEN $3::timestamptz - ($5 || ' hours')::interval AND $3::timestamptz + ($5 || ' hours')::interval
          AND (bus_id = $1 OR conductor_id = $2)`,
      [data.bus_id, data.conductor_id, data.departure_at, id || 0, String(CONFLICT_HOURS)],
    )
    const busy = {}
    if (conflicts.rows.some((c) => c.bus_id === data.bus_id)) {
      busy.bus_id = `This bus has another trip within ${CONFLICT_HOURS} hours of that time.`
    }
    if (conflicts.rows.some((c) => c.conductor_id === data.conductor_id)) {
      busy.conductor_id = `This conductor has another trip within ${CONFLICT_HOURS} hours of that time.`
    }
    if (Object.keys(busy).length) fail(busy)

    if (!id) {
      const created = await q(
        `INSERT INTO trips (route_id, bus_id, conductor_id, departure_at) VALUES ($1, $2, $3, $4) RETURNING id`,
        [data.route_id, data.bus_id, data.conductor_id, data.departure_at],
      )
      const tripId = created.rows[0].id
      await q(`INSERT INTO trip_seats (trip_id, seat_no) SELECT $1, n FROM generate_series(1, $2::int) AS n`, [
        tripId,
        bus.rows[0].seats,
      ])
      return tripId
    }

    const existing = await q('SELECT * FROM trips WHERE id = $1 FOR UPDATE', [id])
    const old = existing.rows[0]
    if (!old) throw new HttpError(404, 'Trip not found.')
    if (old.status !== 'scheduled') throw new HttpError(409, 'Only scheduled trips can be edited.')
    const active = await q(`SELECT count(*)::int AS n FROM bookings WHERE trip_id = $1 AND status <> 'cancelled'`, [id])
    if (active.rows[0].n && (old.route_id !== data.route_id || old.bus_id !== data.bus_id)) {
      fail({ bus_id: 'This trip already has bookings, so its route and bus cannot change.' })
    }
    await q('UPDATE trips SET route_id = $2, bus_id = $3, conductor_id = $4, departure_at = $5 WHERE id = $1', [
      id,
      data.route_id,
      data.bus_id,
      data.conductor_id,
      data.departure_at,
    ])
    if (old.bus_id !== data.bus_id) {
      await q('DELETE FROM trip_seats WHERE trip_id = $1', [id])
      await q(`INSERT INTO trip_seats (trip_id, seat_no) SELECT $1, n FROM generate_series(1, $2::int) AS n`, [
        id,
        bus.rows[0].seats,
      ])
    }
    return id
  })
  res.status(id ? 200 : 201).json({ id: trip })
}
router.post('/trips', (req, res) => saveTrip(req, res))
router.put('/trips/:id', (req, res) => saveTrip(req, res, Number(req.params.id)))

router.delete('/trips/:id', async (req, res) => {
  const used = await query('SELECT count(*)::int AS n FROM bookings WHERE trip_id = $1', [req.params.id])
  if (used.rows[0].n) {
    throw new HttpError(409, 'This trip has bookings, so it cannot be deleted. Use "Cancel trip" in Bookings instead.')
  }
  await query('DELETE FROM trips WHERE id = $1', [req.params.id])
  res.json({ ok: true })
})

// ---------- D1-b: bookings, counter payments, refunds ----------
router.get('/bookings', async (req, res) => {
  const where = []
  const params = []
  if (req.query.tripId) {
    params.push(Number(req.query.tripId))
    where.push(`t.id = $${params.length}`)
  }
  if (req.query.date) {
    const [start, end] = manilaDayRange(String(req.query.date))
    params.push(start, end)
    where.push(`t.departure_at >= $${params.length - 1} AND t.departure_at < $${params.length}`)
  }
  if (req.query.status === 'refund') {
    where.push(`bk.refund_status = 'pending'`)
  } else if (req.query.status) {
    params.push(String(req.query.status))
    where.push(`bk.status = $${params.length}`)
  }
  if (req.query.q) {
    params.push(`%${String(req.query.q).trim()}%`)
    where.push(`(bk.ref_no ILIKE $${params.length} OR u.name ILIKE $${params.length})`)
  }
  // The newest 200 matches; filters narrow it down further.
  res.json(await loadBookings(where.join(' AND ') || 'TRUE', params, 't.departure_at DESC, bk.id DESC', 200))
})

// Counter payment: paid in full? → Mark Paid, else keep Reserved
router.post('/bookings/:id/mark-paid', async (req, res) => {
  const id = Number(req.params.id)
  const received = Number(req.body?.amountReceived)
  const booking = await loadBooking(id)
  if (!booking) throw new HttpError(404, 'Booking not found.')
  if (booking.status !== 'reserved') throw new HttpError(409, 'Only reserved bookings can be paid at the counter.')
  if (!(received >= booking.total)) {
    const short = (booking.total - (received || 0)).toFixed(2)
    throw new HttpError(400, `Amount is short by ₱${short}. The booking stays Reserved.`, {
      amountReceived: `Collect the full ₱${booking.total.toFixed(2)}.`,
    })
  }
  await query(
    `UPDATE bookings SET status = 'paid', payment_method = 'counter', amount_paid = total, paid_at = now() WHERE id = $1`,
    [id],
  )
  res.json(await loadBooking(id))
})

// Refund request → release refund
router.post('/bookings/:id/release-refund', async (req, res) => {
  const { rows } = await query(
    `UPDATE bookings SET refund_status = 'released' WHERE id = $1 AND refund_status = 'pending' RETURNING id, user_id, ref_no, refund_amount::float AS amount`,
    [req.params.id],
  )
  if (!rows[0]) throw new HttpError(409, 'This booking has no pending refund.')
  await query('INSERT INTO notifications (user_id, message) VALUES ($1, $2)', [
    rows[0].user_id,
    `Your refund of ₱${rows[0].amount.toFixed(2)} for booking ${rows[0].ref_no} has been released.`,
  ])
  res.json(await loadBooking(rows[0].id))
})

// Cancel a trip → cancel all its bookings, refund 100%, notify
router.post('/trips/:id/cancel', async (req, res) => {
  const id = Number(req.params.id)
  const count = await tx(async (q) => {
    const t = await q(
      `SELECT t.*, r.origin, r.destination FROM trips t JOIN routes r ON r.id = t.route_id WHERE t.id = $1 FOR UPDATE OF t`,
      [id],
    )
    const trip = t.rows[0]
    if (!trip) throw new HttpError(404, 'Trip not found.')
    if (trip.status !== 'scheduled') throw new HttpError(409, 'Only scheduled trips can be cancelled.')

    await q(`UPDATE trips SET status = 'cancelled' WHERE id = $1`, [id])
    const affected = await q(
      `UPDATE bookings
          SET status = 'cancelled', cancel_reason = 'Trip cancelled by the bus company', cancelled_at = now(),
              refund_amount = amount_paid,
              refund_status = CASE WHEN amount_paid > 0 THEN 'released' ELSE 'none' END
        WHERE trip_id = $1 AND status IN ('pending', 'reserved', 'paid')
        RETURNING user_id, ref_no, amount_paid::float AS amount`,
      [id],
    )
    await q(
      `UPDATE trip_seats SET status = 'available', held_by = NULL, held_until = NULL, booking_id = NULL WHERE trip_id = $1`,
      [id],
    )
    const when = new Date(trip.departure_at).toLocaleString('en-PH', {
      timeZone: 'Asia/Manila',
      dateStyle: 'medium',
      timeStyle: 'short',
    })
    for (const b of affected.rows) {
      const refund = b.amount > 0 ? ` A full refund of ₱${b.amount.toFixed(2)} has been released.` : ''
      await q('INSERT INTO notifications (user_id, message) VALUES ($1, $2)', [
        b.user_id,
        `Your trip ${trip.origin} → ${trip.destination} on ${when} (booking ${b.ref_no}) was cancelled.${refund}`,
      ])
    }
    return affected.rows.length
  })
  res.json({ ok: true, cancelledBookings: count })
})

// ---------- D1: users ----------
router.get('/users', async (req, res) => {
  const role = ['passenger', 'admin', 'conductor'].includes(req.query.role) ? req.query.role : null
  const { rows } = await query(
    `SELECT id, name, email, mobile, role, active, created_at FROM users ${role ? 'WHERE role = $1' : ''} ORDER BY role, name`,
    role ? [role] : [],
  )
  res.json(rows)
})

// Add conductor
router.post('/users', async (req, res) => {
  const { data, fields } = validateAccount(req.body)
  if (fields) fail(fields)
  const used = await query('SELECT 1 FROM users WHERE email = $1', [data.email])
  if (used.rows.length) fail({ email: 'This email is already registered.' })
  const hash = await bcrypt.hash(data.password, 10)
  const { rows } = await query(
    `INSERT INTO users (name, email, mobile, password_hash, role) VALUES ($1, $2, $3, $4, 'conductor')
     RETURNING id, name, email, mobile, role, active, created_at`,
    [data.name, data.email, data.mobile, hash],
  )
  res.status(201).json(rows[0])
})

// Deactivate / reactivate account
router.patch('/users/:id', async (req, res) => {
  const id = Number(req.params.id)
  const active = Boolean(req.body?.active)
  if (id === req.user.id) throw new HttpError(409, 'You cannot deactivate your own account.')
  if (!active) {
    const trips = await query(
      `SELECT count(*)::int AS n FROM trips WHERE conductor_id = $1 AND status = 'scheduled' AND departure_at > now()`,
      [id],
    )
    if (trips.rows[0].n) {
      throw new HttpError(
        409,
        `This conductor has ${trips.rows[0].n} upcoming trip(s). Assign another conductor first.`,
      )
    }
  }
  const { rows } = await query(
    'UPDATE users SET active = $2 WHERE id = $1 RETURNING id, name, email, mobile, role, active, created_at',
    [id, active],
  )
  if (!rows[0]) throw new HttpError(404, 'User not found.')
  res.json(rows[0])
})

// ---------- D1: reports — sales and occupancy per route and date ----------
router.get('/reports', async (req, res) => {
  const from = /^\d{4}-\d{2}-\d{2}$/.test(req.query.from || '') ? req.query.from : null
  const to = /^\d{4}-\d{2}-\d{2}$/.test(req.query.to || '') ? req.query.to : null
  if (!from || !to || from > to) {
    throw new HttpError(400, 'Choose a valid date range.', { from: 'Pick a start date on or before the end date.' })
  }
  const [start] = manilaDayRange(from)
  const [, end] = manilaDayRange(to)
  const { rows } = await query(
    `SELECT r.origin, r.destination,
            to_char(t.departure_at + interval '8 hours', 'YYYY-MM-DD') AS travel_date,
            count(DISTINCT t.id)::int AS trips,
            sum(b.seats)::int AS capacity,
            sum((SELECT count(*) FROM trip_seats s WHERE s.trip_id = t.id AND s.status IN ('booked', 'boarded')))::int AS seats_sold,
            coalesce(sum((SELECT sum(bk.amount_paid - CASE WHEN bk.refund_status = 'released' THEN bk.refund_amount ELSE 0 END)
                            FROM bookings bk WHERE bk.trip_id = t.id)), 0)::float AS sales
       FROM trips t JOIN routes r ON r.id = t.route_id JOIN buses b ON b.id = t.bus_id
      WHERE t.departure_at >= $1 AND t.departure_at < $2 AND t.status <> 'cancelled'
      GROUP BY r.origin, r.destination, travel_date
      ORDER BY travel_date, r.origin, r.destination`,
    [start, end],
  )
  res.json(rows)
})

export default router
