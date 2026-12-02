// Runs the real API against a fresh, throwaway local database.
import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const dir = mkdtempSync(join(tmpdir(), 'southline-test-'))
process.env.PGLITE_DIR = dir
delete process.env.DATABASE_URL

const { default: app } = await import('../server/app.js')
const { seed } = await import('../server/seed.js')
const { query } = await import('../server/db.js')

let server
let base

const call = async (method, path, body, token) => {
  const res = await fetch(base + path, {
    method,
    headers: { 'content-type': 'application/json', ...(token && { authorization: `Bearer ${token}` }) },
    body: body && JSON.stringify(body),
  })
  return { status: res.status, body: await res.json() }
}
const login = async (email) => (await call('POST', '/auth/login', { email, password: 'password123' })).body.token

// A trip a few days ahead and one of its free seats.
async function freeSeat() {
  const trip = (
    await query(
      `SELECT id FROM trips WHERE status = 'scheduled' AND departure_at > now() + interval '3 days' ORDER BY departure_at LIMIT 1`,
    )
  ).rows[0]
  const seat = (
    await query(`SELECT seat_no FROM trip_seats WHERE trip_id = $1 AND status = 'available' ORDER BY seat_no LIMIT 1`, [
      trip.id,
    ])
  ).rows[0].seat_no
  return { tripId: trip.id, seat }
}

before(async () => {
  await seed({ reset: true })
  server = app.listen(0)
  base = `http://localhost:${server.address().port}/api`
})

after(() => {
  server.close()
  rmSync(dir, { recursive: true, force: true })
})

test('two passengers racing for one seat: only one gets it', async () => {
  const [a, b] = [await login('carlo@example.com'), await login('bea@example.com')]
  const { tripId, seat } = await freeSeat()
  const results = await Promise.all(
    [a, b].map((t) => call('POST', `/trips/${tripId}/hold`, { seats: [seat], passengers: 1 }, t)),
  )
  assert.deepEqual(results.map((r) => r.status).sort(), [200, 409])
})

test('a late payment cannot buy a seat someone else took after the timer', async () => {
  const [a, b] = [await login('paolo@example.com'), await login('kim@example.com')]
  const { tripId, seat } = await freeSeat()
  const passengers = (name) => [{ seat_no: seat, name, discount_type: 'none' }]

  await call('POST', `/trips/${tripId}/hold`, { seats: [seat], passengers: 1 }, a)
  const late = await call('POST', '/bookings', { tripId, paymentMethod: 'gcash', passengers: passengers('Paolo') }, a)
  // The 10 minutes pass.
  await query(`UPDATE trip_seats SET held_until = now() - interval '1 second' WHERE trip_id = $1 AND seat_no = $2`, [
    tripId,
    seat,
  ])

  await call('POST', `/trips/${tripId}/hold`, { seats: [seat], passengers: 1 }, b)
  const onTime = await call('POST', '/bookings', { tripId, paymentMethod: 'gcash', passengers: passengers('Kim') }, b)
  const onTimePay = await call('POST', `/bookings/${onTime.body.id}/pay`, { method: 'gcash' }, b)
  assert.equal(onTimePay.body.status, 'paid')

  const latePay = await call('POST', `/bookings/${late.body.id}/pay`, { method: 'gcash' }, a)
  assert.equal(latePay.status, 410)
  const paid = await query(
    `SELECT count(*)::int AS n FROM bookings bk JOIN booking_passengers p ON p.booking_id = bk.id
      WHERE bk.trip_id = $1 AND p.seat_no = $2 AND bk.status = 'paid'`,
    [tripId, seat],
  )
  assert.equal(paid.rows[0].n, 1)
})

test('wrong passwords sent at the same moment still lock the account', async () => {
  const tries = await Promise.all(
    Array.from({ length: 8 }, () => call('POST', '/auth/login', { email: 'juan@busticket.ph', password: 'wrong' })),
  )
  assert.ok(tries.some((t) => t.status === 423))
  const correct = await call('POST', '/auth/login', { email: 'juan@busticket.ph', password: 'password123' })
  assert.equal(correct.status, 423)
})

test('a non-number id in the URL is a 404, not a server error', async () => {
  const token = await login('carlo@example.com')
  assert.equal((await call('POST', '/bookings/abc/pay', { method: 'gcash' }, token)).status, 404)
})

test('a deactivated account loses access right away', async () => {
  const admin = await login('admin@busticket.ph')
  const conductor = await login('liza@busticket.ph')
  assert.equal((await call('GET', '/conductor/trips', undefined, conductor)).status, 200)
  const liza = (await query(`SELECT id FROM users WHERE email = 'liza@busticket.ph'`)).rows[0].id
  // Free her from her trips first, as the Users page requires.
  await query(`UPDATE trips SET status = 'cancelled' WHERE conductor_id = $1`, [liza])
  assert.equal((await call('PATCH', `/admin/users/${liza}`, { active: false }, admin)).status, 200)
  assert.equal((await call('GET', '/conductor/trips', undefined, conductor)).status, 401)
})

// Books one seat online and pays, returning the booking.
async function paidBooking(token, discount = 'none') {
  const { tripId, seat } = await freeSeat()
  await call('POST', `/trips/${tripId}/hold`, { seats: [seat], passengers: 1 }, token)
  const booking = await call(
    'POST',
    '/bookings',
    { tripId, paymentMethod: 'gcash', passengers: [{ seat_no: seat, name: 'Test Rider', discount_type: discount }] },
    token,
  )
  return (await call('POST', `/bookings/${booking.body.id}/pay`, { method: 'gcash' }, token)).body
}

test('cancelling 24+ hours ahead refunds 80%, and the admin can release it', async () => {
  const passenger = await login('rina@example.com')
  const admin = await login('admin@busticket.ph')
  const booking = await paidBooking(passenger)
  assert.equal(booking.status, 'paid')

  const cancelled = (await call('POST', `/bookings/${booking.id}/cancel`, undefined, passenger)).body
  assert.equal(cancelled.status, 'cancelled')
  assert.equal(cancelled.refund_amount, Math.round(booking.amount_paid * 0.8 * 100) / 100)
  assert.equal(cancelled.refund_status, 'pending')

  const released = (await call('POST', `/admin/bookings/${booking.id}/release-refund`, undefined, admin)).body
  assert.equal(released.refund_status, 'released')
})

test('boarding a student ticket without a valid ID collects the fare difference', async () => {
  const passenger = await login('miguel@example.com')
  const booking = await paidBooking(passenger, 'student')
  const conductorEmail = (
    await query(`SELECT u.email FROM trips t JOIN users u ON u.id = t.conductor_id WHERE t.id = $1`, [booking.trip_id])
  ).rows[0].email
  const conductor = await login(conductorEmail)

  const verify = await call('POST', `/conductor/trips/${booking.trip_id}/verify`, { ref: booking.ref_no }, conductor)
  assert.equal(verify.status, 200)
  const boarded = (
    await call('POST', `/conductor/trips/${booking.trip_id}/board`, { ref: booking.ref_no, idShown: {} }, conductor)
  ).body
  const p = booking.passengers[0]
  assert.equal(boarded.boarded, 1)
  assert.equal(boarded.collected, Math.round((p.base_fare - p.fare) * 100) / 100)
})

test('bad input is refused with a clear message, not a server error', async () => {
  const passenger = await login('jessa@example.com')
  const { tripId } = await freeSeat()
  const tooMany = await call(
    'POST',
    `/trips/${tripId}/hold`,
    { seats: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11], passengers: 11 },
    passenger,
  )
  assert.equal(tooMany.status, 400)
  const textSeats = await call('POST', `/trips/${tripId}/hold`, { seats: '5', passengers: 1 }, passenger)
  assert.equal(textSeats.status, 400)
  const badDate = await call('GET', '/trips?origin=Tanza&destination=Cubao&date=2026-02-30&passengers=1')
  assert.equal(badDate.status, 400)
})

test('a bus with upcoming trips cannot change its seat count', async () => {
  const admin = await login('admin@busticket.ph')
  const bus = (await query(`SELECT id, plate_no, type, seats FROM buses WHERE plate_no = 'ACN 1204'`)).rows[0]
  const res = await call(
    'PUT',
    `/admin/buses/${bus.id}`,
    { plate_no: bus.plate_no, type: bus.type, seats: bus.seats - 4 },
    admin,
  )
  assert.equal(res.status, 400)
  assert.match(res.body.fields.seats, /upcoming trip/)
})
