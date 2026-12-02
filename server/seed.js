// Demo data: Cavite routes, buses, conductors, trips and sample bookings.
// Run `npm run db:seed` to reset the database to this data.
import bcrypt from 'bcryptjs'
import { readFile } from 'node:fs/promises'
import { pathToFileURL } from 'node:url'
import { exec, tx } from './db.js'
import { addDays, manilaToday, fareFor, makeRefNo } from './rules.js'

// Demo accounts (shown on the Login page). Password for all: password123
export const DEMO_PASSWORD = 'password123'
const ADMIN = { name: 'Terminal Admin', email: 'admin@busticket.ph', mobile: '09170000001', role: 'admin' }
const PASSENGER = { name: 'Juan Dela Cruz', email: 'juan@busticket.ph', mobile: '09171234567', role: 'passenger' }
const CONDUCTORS = [
  { name: 'Maria Santos', email: 'maria@busticket.ph', mobile: '09181110001' },
  { name: 'Jose Reyes', email: 'jose@busticket.ph', mobile: '09181110002' },
  { name: 'Ana Cruz', email: 'ana@busticket.ph', mobile: '09181110003' },
  { name: 'Mark Villanueva', email: 'mark@busticket.ph', mobile: '09181110004' },
  { name: 'Liza Ramos', email: 'liza@busticket.ph', mobile: '09181110005' },
]
const OTHER_PASSENGERS = [
  'Carlo Mendoza',
  'Bea Garcia',
  'Paolo Aquino',
  'Kim Navarro',
  'Rina Bautista',
  'Miguel Torres',
  'Jessa Flores',
  'Noel Castillo',
  'Trisha Gomez',
  'Ramon Lim',
]

const ROUTES = [
  ['Tanza', 'PITX', 85],
  ['PITX', 'Tanza', 85],
  ['Tanza', 'Cubao', 150],
  ['Cubao', 'Tanza', 150],
  ['Tanza', 'Tagaytay', 120],
  ['Tagaytay', 'Tanza', 120],
  ['Tanza', 'Baguio', 750],
  ['Baguio', 'Tanza', 750],
]

const BUSES = [
  ['RGL 3310', 'Regular', 49],
  ['ACN 1204', 'Aircon', 45],
  ['ACN 2041', 'Aircon', 41],
  ['DLX 7001', 'Deluxe', 30],
  ['RGL 4520', 'Regular', 45],
  ['DLX 7002', 'Deluxe', 30], // spare bus with no trips
]

// Daily schedule: [bus index, conductor index, [[origin, destination, 'HH:MM'], ...]]
const SCHEDULE = [
  [
    0,
    0,
    [
      ['Tanza', 'PITX', '06:00'],
      ['PITX', 'Tanza', '10:00'],
      ['Tanza', 'PITX', '14:00'],
      ['PITX', 'Tanza', '18:00'],
    ],
  ],
  [
    1,
    1,
    [
      ['Tanza', 'PITX', '08:00'],
      ['PITX', 'Tanza', '12:00'],
      ['Tanza', 'PITX', '16:00'],
      ['PITX', 'Tanza', '20:00'],
    ],
  ],
  [
    2,
    2,
    [
      ['Tanza', 'Cubao', '07:00'],
      ['Cubao', 'Tanza', '13:00'],
      ['Tanza', 'Cubao', '19:00'],
    ],
  ],
  [
    4,
    4,
    [
      ['Tanza', 'Tagaytay', '07:30'],
      ['Tagaytay', 'Tanza', '11:30'],
      ['Tanza', 'Tagaytay', '15:30'],
    ],
  ],
]
// Night bus to Baguio, alternating direction each day.
const NIGHT_BUS = [3, 3, '21:00']

const DROP = `DROP TABLE IF EXISTS notifications, searches, booking_passengers, trip_seats, bookings, trips, routes, buses, users CASCADE`

export async function seed({ reset = false } = {}) {
  if (reset) {
    await exec(DROP)
    await exec(await readFile(new URL('./sql/schema.sql', import.meta.url), 'utf8'))
  }
  const hash = await bcrypt.hash(DEMO_PASSWORD, 10)
  const today = manilaToday()
  const now = Date.now()
  let rand = 7
  const random = () => (rand = (rand * 16807) % 2147483647) / 2147483647 // repeatable

  await tx(async (q) => {
    const addUser = async (u, role) =>
      (
        await q(
          `INSERT INTO users (name, email, mobile, password_hash, role) VALUES ($1, $2, $3, $4, $5) RETURNING id`,
          [u.name, u.email, u.mobile, hash, role],
        )
      ).rows[0].id

    await addUser(ADMIN, 'admin')
    const juan = await addUser(PASSENGER, 'passenger')
    const conductors = []
    for (const c of CONDUCTORS) conductors.push(await addUser(c, 'conductor'))
    const others = []
    for (const [i, name] of OTHER_PASSENGERS.entries()) {
      const email = `${name.split(' ')[0].toLowerCase()}@example.com`
      others.push(await addUser({ name, email, mobile: `0917555${String(1000 + i).slice(-4)}` }, 'passenger'))
    }

    const routeId = {}
    for (const [o, d, fare] of ROUTES) {
      routeId[`${o}>${d}`] = (
        await q('INSERT INTO routes (origin, destination, fare) VALUES ($1, $2, $3) RETURNING id', [o, d, fare])
      ).rows[0].id
    }
    const buses = []
    for (const [plate, type, seats] of BUSES) {
      buses.push({
        seats,
        id: (
          await q('INSERT INTO buses (plate_no, type, seats) VALUES ($1, $2, $3) RETURNING id', [plate, type, seats])
        ).rows[0].id,
      })
    }

    // Trips from 2 days ago to 20 days ahead.
    const trips = []
    for (let offset = -2; offset <= 20; offset++) {
      const day = addDays(today, offset)
      const legs = SCHEDULE.flatMap(([bus, cond, list]) => list.map(([o, d, time]) => ({ bus, cond, o, d, time })))
      const nightOut = offset % 2 === 0
      legs.push({
        bus: NIGHT_BUS[0],
        cond: NIGHT_BUS[1],
        time: NIGHT_BUS[2],
        o: nightOut ? 'Tanza' : 'Baguio',
        d: nightOut ? 'Baguio' : 'Tanza',
      })
      for (const leg of legs) {
        const departure = new Date(`${day}T${leg.time}:00+08:00`)
        const status = departure.getTime() < now ? 'departed' : 'scheduled'
        const id = (
          await q(
            `INSERT INTO trips (route_id, bus_id, conductor_id, departure_at, status) VALUES ($1, $2, $3, $4, $5) RETURNING id`,
            [routeId[`${leg.o}>${leg.d}`], buses[leg.bus].id, conductors[leg.cond], departure, status],
          )
        ).rows[0].id
        await q(`INSERT INTO trip_seats (trip_id, seat_no) SELECT $1, n FROM generate_series(1, $2::int) AS n`, [
          id,
          buses[leg.bus].seats,
        ])
        const fare = ROUTES.find(([o, d]) => o === leg.o && d === leg.d)[2]
        trips.push({ id, departure, status, fare, seats: buses[leg.bus].seats, cond: leg.cond, offset })
      }
    }

    const book = async ({ trip, user, names, status, method, discounts = [] }) => {
      const free = await q(
        `SELECT seat_no FROM trip_seats WHERE trip_id = $1 AND status = 'available' ORDER BY seat_no`,
        [trip.id],
      )
      const start = Math.floor(random() * Math.max(1, free.rows.length - names.length))
      const seats = free.rows.slice(start, start + names.length).map((r) => r.seat_no)
      if (seats.length < names.length) return null
      const pax = names.map((name, i) => ({
        name,
        seat: seats[i],
        disc: discounts[i] || 'none',
        fare: fareFor(trip.fare, discounts[i]),
      }))
      const total = pax.reduce((s, p) => s + p.fare, 0)
      const paid = status === 'reserved' ? 0 : total
      // Paid some time in the last 1.5 days, and always before departure.
      const paidAt =
        status === 'reserved' ? null : new Date(Math.min(now - random() * 1.5 * 864e5, trip.departure.getTime() - 36e5))
      const id = (
        await q(
          `INSERT INTO bookings (ref_no, user_id, trip_id, status, payment_method, total, amount_paid, paid_at, created_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8::timestamptz, coalesce($8::timestamptz, now())) RETURNING id`,
          [makeRefNo(), user, trip.id, status, method, total, paid, paidAt],
        )
      ).rows[0].id
      const boarded = status === 'completed'
      for (const p of pax) {
        await q(
          `INSERT INTO booking_passengers (booking_id, seat_no, name, discount_type, base_fare, fare, boarded, boarded_at)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
          [id, p.seat, p.name, p.disc, trip.fare, p.fare, boarded, boarded ? trip.departure : null],
        )
      }
      await q(`UPDATE trip_seats SET status = $3, booking_id = $4 WHERE trip_id = $1 AND seat_no = ANY($2::int[])`, [
        trip.id,
        seats,
        boarded ? 'boarded' : 'booked',
        id,
      ])
      return id
    }

    // Filler bookings so the dashboard and reports have numbers (2 days ago up to 2 days ahead).
    for (const trip of trips.filter((t) => t.offset <= 2)) {
      const count = trip.status === 'departed' ? 6 + Math.floor(random() * 6) : 2 + Math.floor(random() * 4)
      for (let i = 0; i < count; i++) {
        const user = others[Math.floor(random() * others.length)]
        const name = OTHER_PASSENGERS[others.indexOf(user)]
        const group = 1 + Math.floor(random() * 3)
        const names = [
          name,
          ...['Companion A', 'Companion B'].slice(0, group - 1).map((c) => `${name.split(' ')[0]}'s ${c}`),
        ]
        const disc = random() < 0.2 ? ['student'] : random() < 0.1 ? ['senior'] : []
        const status = trip.status === 'departed' ? 'completed' : random() < 0.15 ? 'reserved' : 'paid'
        await book({
          trip,
          user,
          names,
          status,
          method: status === 'reserved' ? 'counter' : random() < 0.6 ? 'gcash' : 'card',
          discounts: disc,
        })
      }
    }

    // Juan's own bookings for the demo.
    const nextFor = (cond, minHours) =>
      trips.find((t) => t.status === 'scheduled' && t.cond === cond && t.departure.getTime() - now > minHours * 36e5)
    const past = trips.find((t) => t.status === 'departed' && t.cond === 2)
    if (past) await book({ trip: past, user: juan, names: ['Juan Dela Cruz'], status: 'completed', method: 'gcash' })
    const soon = nextFor(0, 1) // Maria's next trip: board this one on the Conductor page
    if (soon) {
      await book({
        trip: soon,
        user: juan,
        names: ['Juan Dela Cruz', 'Ana Dela Cruz'],
        status: 'paid',
        method: 'gcash',
        discounts: ['none', 'student'],
      })
    }
    const later = nextFor(2, 30) // more than 24 h away: cancelling gives an 80% refund
    if (later) await book({ trip: later, user: juan, names: ['Juan Dela Cruz'], status: 'reserved', method: 'counter' })
  })
}

// CLI: `npm run db:seed`
if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  await seed({ reset: true })
  console.log(`Database reset with demo data. Demo password: ${DEMO_PASSWORD}`)
  process.exit(0)
}
