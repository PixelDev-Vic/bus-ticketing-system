// Business rules taken straight from the system flowchart.
import { query } from './db.js'

export { fareFor, refundFor } from '../shared/fares.js'

export const HOLD_MINUTES = 10 // C2: seats are held for 10 minutes
export const MAX_DAYS_AHEAD = 30 // C1: travel date is today up to 30 days ahead
export const LOGIN_MAX_TRIES = 5 // B: lock login after the 5th failed try
export const LOCK_MINUTES = 5
export const CONFLICT_HOURS = 3 // D1-a: a bus / conductor is busy 3 hours around a trip
export const DISCOUNT_TYPES = ['none', 'student', 'senior', 'pwd']
export const MAX_SEATS_PER_BOOKING = 10

// "YYYY-MM-DD" that is a real calendar day (rejects 2026-12-32, 2026-02-30).
export function isRealDate(str) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(str)) return false
  const d = new Date(`${str}T00:00:00Z`)
  return !Number.isNaN(d.getTime()) && d.toISOString().startsWith(str)
}

// The Philippines is UTC+8 all year (no daylight saving).
const MANILA_OFFSET_MS = 8 * 60 * 60 * 1000

export class HttpError extends Error {
  constructor(status, message, fields) {
    super(message)
    this.status = status
    this.fields = fields
  }
}

// Route ids must be whole numbers; anything else is "not found" instead of a database error.
export function numericId(_req, _res, next, id) {
  if (!/^\d+$/.test(id)) throw new HttpError(404, 'Not found.')
  next()
}

export function manilaToday() {
  return new Date(Date.now() + MANILA_OFFSET_MS).toISOString().slice(0, 10)
}

export function addDays(dateStr, days) {
  const d = new Date(`${dateStr}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + days)
  return d.toISOString().slice(0, 10)
}

// Start and end (as Date) of a Manila calendar day.
export function manilaDayRange(dateStr) {
  const start = new Date(`${dateStr}T00:00:00+08:00`)
  const end = new Date(start.getTime() + 24 * 60 * 60 * 1000)
  return [start, end]
}

export function makeRefNo() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  let out = ''
  for (let i = 0; i < 6; i++) out += chars[Math.floor(Math.random() * chars.length)]
  return `BT-${out}`
}

// Timed rules (C2, C4, D1-b). Run before API requests instead of a scheduled job.
let lastRun = 0
export async function runExpiry() {
  if (Date.now() - lastRun < 10_000) return
  lastRun = Date.now()

  // Online payment not finished before the hold timer ended → cancel booking.
  await query(`
    UPDATE bookings b
       SET status = 'cancelled', cancel_reason = 'Payment time ran out', cancelled_at = now()
     WHERE b.status = 'pending'
       AND (EXISTS (SELECT 1 FROM trip_seats s WHERE s.booking_id = b.id AND s.held_until < now())
            OR NOT EXISTS (SELECT 1 FROM trip_seats s WHERE s.booking_id = b.id))`)

  // Unpaid counter reservations cancel themselves 1 hour before departure.
  await query(`
    UPDATE bookings b
       SET status = 'cancelled', cancel_reason = 'Not paid 1 hour before departure', cancelled_at = now()
      FROM trips t
     WHERE b.trip_id = t.id AND b.status = 'reserved'
       AND t.departure_at - interval '1 hour' < now()`)

  // Held seats whose timer ended go back to Available.
  await query(`
    UPDATE trip_seats
       SET status = 'available', held_by = NULL, held_until = NULL, booking_id = NULL
     WHERE status = 'held' AND held_until < now()`)

  // Seats of cancelled bookings go back to Available.
  await query(`
    UPDATE trip_seats s
       SET status = 'available', held_by = NULL, held_until = NULL, booking_id = NULL
      FROM bookings b
     WHERE s.booking_id = b.id AND b.status = 'cancelled' AND s.status IN ('held', 'booked')`)
}
