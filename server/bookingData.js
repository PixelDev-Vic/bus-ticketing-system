// Loads bookings with their trip, route, bus and passenger details.
import { query } from './db.js'

const BOOKING_SELECT = `
  SELECT bk.id, bk.ref_no, bk.status, bk.payment_method,
         bk.total::float AS total, bk.amount_paid::float AS amount_paid,
         bk.refund_amount::float AS refund_amount, bk.refund_status, bk.cancel_reason,
         bk.created_at, bk.paid_at, bk.cancelled_at,
         u.id AS user_id, u.name AS user_name, u.email AS user_email, u.mobile AS user_mobile,
         t.id AS trip_id, t.departure_at, t.status AS trip_status,
         r.origin, r.destination, r.fare::float AS base_fare,
         b.plate_no, b.type AS bus_type,
         (SELECT max(s.held_until) FROM trip_seats s WHERE s.booking_id = bk.id AND s.status = 'held') AS held_until
    FROM bookings bk
    JOIN users u ON u.id = bk.user_id
    JOIN trips t ON t.id = bk.trip_id
    JOIN routes r ON r.id = t.route_id
    JOIN buses b ON b.id = t.bus_id`

export async function loadBookings(where = 'TRUE', params = [], order = 'bk.created_at DESC', limit = null) {
  const limitSql = limit ? ` LIMIT ${Number(limit)}` : ''
  const { rows } = await query(`${BOOKING_SELECT} WHERE ${where} ORDER BY ${order}${limitSql}`, params)
  if (!rows.length) return []
  const ids = rows.map((r) => r.id)
  const pax = await query(
    `SELECT id, booking_id, seat_no, name, discount_type, base_fare::float AS base_fare, fare::float AS fare,
            boarded, boarded_at, fare_diff_collected::float AS fare_diff_collected
       FROM booking_passengers WHERE booking_id = ANY($1::int[]) ORDER BY seat_no`,
    [ids],
  )
  const byBooking = new Map(ids.map((id) => [id, []]))
  for (const p of pax.rows) byBooking.get(p.booking_id).push(p)
  return rows.map((r) => ({ ...r, passengers: byBooking.get(r.id) }))
}

export async function loadBooking(id) {
  const [booking] = await loadBookings('bk.id = $1', [id])
  return booking || null
}
