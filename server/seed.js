// Demo data: Cavite routes, buses, conductors, trips and sample bookings.
// Run `npm run db:seed` to reset the database to this data.
import bcrypt from 'bcryptjs'
import { readFile } from 'node:fs/promises'
import { pathToFileURL } from 'node:url'
import { exec, query, tx, wipeLocalDb } from './db.js'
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
const SERIAL_TABLES = ['users', 'routes', 'buses', 'trips', 'bookings', 'booking_passengers']

// Inserts many rows with one query: each column is sent as one array and unnested by Postgres.
async function bulkInsert(q, table, columns, rows) {
  if (!rows.length) return
  const names = columns.map(([name]) => name)
  const arrays = columns.map((_, i) => rows.map((r) => r[i]))
  const unnest = columns.map(([, type], i) => `$${i + 1}::${type}[]`).join(', ')
  await q(`INSERT INTO ${table} (${names.join(', ')}) SELECT * FROM unnest(${unnest})`, arrays)
}

// Loads the demo data only when the database has no users yet (used when the API starts).
export async function seedIfEmpty() {
  const { rows } = await query('SELECT count(*)::int AS n FROM users')
  if (rows[0].n === 0) await seed()
}

export async function seed({ reset = false } = {}) {
  if (reset) {
    await exec(DROP)
    await exec(await readFile(new URL('./sql/schema.sql', import.meta.url), 'utf8'))
  }
  const hash = await bcrypt.hash(DEMO_PASSWORD, 10)
  const today = manilaToday()
  const now = Date.now()
  const iso = (d) => (d ? new Date(d).toISOString() : null)
  let rand = 7
  const random = () => (rand = (rand * 16807) % 2147483647) / 2147483647 // repeatable

  // Build every row in memory first, then send each table in one query.
  const users = []
  const addUser = (u, role) => {
    const id = users.length + 1
    users.push([id, u.name, u.email, u.mobile, hash, role])
    return id
  }
  addUser(ADMIN, 'admin')
  const juan = addUser(PASSENGER, 'passenger')
  const conductors = CONDUCTORS.map((c) => addUser(c, 'conductor'))
  const others = OTHER_PASSENGERS.map((name, i) =>
    addUser(
      {
        name,
        email: `${name.split(' ')[0].toLowerCase()}@example.com`,
        mobile: `0917555${String(1000 + i).slice(-4)}`,
      },
      'passenger',
    ),
  )

  const routeId = {}
  const routes = ROUTES.map(([o, d, fare], i) => {
    routeId[`${o}>${d}`] = i + 1
    return [i + 1, o, d, fare]
  })
  const buses = BUSES.map(([plate, type, seats], i) => ({ id: i + 1, plate, type, seats }))

  // Trips from 2 days ago to 20 days ahead, each with its own seat list.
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
      const bus = buses[leg.bus]
      trips.push({
        id: trips.length + 1,
        routeId: routeId[`${leg.o}>${leg.d}`],
        busId: bus.id,
        conductorId: conductors[leg.cond],
        departure,
        status: departure.getTime() < now ? 'departed' : 'scheduled',
        fare: ROUTES.find(([o, d]) => o === leg.o && d === leg.d)[2],
        cond: leg.cond,
        offset,
        seats: Array.from({ length: bus.seats }, () => ({ status: 'available', bookingId: null })),
      })
    }
  }

  const bookings = []
  const passengers = []
  const refs = new Set()
  const book = ({ trip, user, names, status, method, discounts = [] }) => {
    const free = trip.seats.flatMap((s, i) => (s.status === 'available' ? [i + 1] : []))
    const start = Math.floor(random() * Math.max(1, free.length - names.length))
    const seatNos = free.slice(start, start + names.length)
    if (seatNos.length < names.length) return
    const pax = names.map((name, i) => ({
      name,
      seat: seatNos[i],
      disc: discounts[i] || 'none',
      fare: fareFor(trip.fare, discounts[i]),
    }))
    const total = pax.reduce((sum, p) => sum + p.fare, 0)
    // Paid some time in the last 1.5 days, and always before departure.
    const paidAt =
      status === 'reserved' ? null : new Date(Math.min(now - random() * 1.5 * 864e5, trip.departure.getTime() - 36e5))
    let ref
    do ref = makeRefNo()
    while (refs.has(ref))
    refs.add(ref)
    const id = bookings.length + 1
    const boarded = status === 'completed'
    bookings.push([
      id,
      ref,
      user,
      trip.id,
      status,
      method,
      total,
      status === 'reserved' ? 0 : total,
      iso(paidAt),
      iso(paidAt ?? now),
    ])
    for (const p of pax) {
      passengers.push([
        passengers.length + 1,
        id,
        p.seat,
        p.name,
        p.disc,
        trip.fare,
        p.fare,
        boarded,
        boarded ? iso(trip.departure) : null,
      ])
      trip.seats[p.seat - 1] = { status: boarded ? 'boarded' : 'booked', bookingId: id }
    }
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
      book({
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
  if (past) book({ trip: past, user: juan, names: ['Juan Dela Cruz'], status: 'completed', method: 'gcash' })
  const soon = nextFor(0, 1) // Maria's next trip: board this one on the Conductor page
  if (soon) {
    book({
      trip: soon,
      user: juan,
      names: ['Juan Dela Cruz', 'Ana Dela Cruz'],
      status: 'paid',
      method: 'gcash',
      discounts: ['none', 'student'],
    })
  }
  // Paid and 48 h+ away, so on demo day cancelling it still gives an 80% refund (and a refund request for the admin).
  const later = nextFor(2, 48)
  if (later) book({ trip: later, user: juan, names: ['Juan Dela Cruz'], status: 'paid', method: 'gcash' })

  await tx(async (q) => {
    // Only one server loads the demo data, even if several start at once.
    await q('SELECT pg_advisory_xact_lock(4242)')
    if ((await q('SELECT count(*)::int AS n FROM users')).rows[0].n > 0) return

    const int = 'int'
    const text = 'text'
    const num = 'numeric'
    const ts = 'timestamptz'
    const bool = 'boolean'
    await bulkInsert(
      q,
      'users',
      [
        ['id', int],
        ['name', text],
        ['email', text],
        ['mobile', text],
        ['password_hash', text],
        ['role', text],
      ],
      users,
    )
    await bulkInsert(
      q,
      'routes',
      [
        ['id', int],
        ['origin', text],
        ['destination', text],
        ['fare', num],
      ],
      routes,
    )
    await bulkInsert(
      q,
      'buses',
      [
        ['id', int],
        ['plate_no', text],
        ['type', text],
        ['seats', int],
      ],
      buses.map((b) => [b.id, b.plate, b.type, b.seats]),
    )
    await bulkInsert(
      q,
      'trips',
      [
        ['id', int],
        ['route_id', int],
        ['bus_id', int],
        ['conductor_id', int],
        ['departure_at', ts],
        ['status', text],
      ],
      trips.map((t) => [t.id, t.routeId, t.busId, t.conductorId, iso(t.departure), t.status]),
    )
    await bulkInsert(
      q,
      'bookings',
      [
        ['id', int],
        ['ref_no', text],
        ['user_id', int],
        ['trip_id', int],
        ['status', text],
        ['payment_method', text],
        ['total', num],
        ['amount_paid', num],
        ['paid_at', ts],
        ['created_at', ts],
      ],
      bookings,
    )
    await bulkInsert(
      q,
      'booking_passengers',
      [
        ['id', int],
        ['booking_id', int],
        ['seat_no', int],
        ['name', text],
        ['discount_type', text],
        ['base_fare', num],
        ['fare', num],
        ['boarded', bool],
        ['boarded_at', ts],
      ],
      passengers,
    )
    await bulkInsert(
      q,
      'trip_seats',
      [
        ['trip_id', int],
        ['seat_no', int],
        ['status', text],
        ['booking_id', int],
      ],
      trips.flatMap((t) => t.seats.map((s, i) => [t.id, i + 1, s.status, s.bookingId])),
    )
    // Ids were set above, so move each id counter past them for rows added later.
    for (const table of SERIAL_TABLES) {
      await q(`SELECT setval(pg_get_serial_sequence('${table}', 'id'), (SELECT max(id) FROM ${table}))`)
    }
  })
}

// CLI: `npm run db:seed`
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    // Locally the database folder is rebuilt from scratch; on Neon the tables are dropped and recreated.
    const wiped = await wipeLocalDb()
    await seed({ reset: !wiped })
    console.log(`Database reset with demo data. Demo password: ${DEMO_PASSWORD}`)
    process.exit(0)
  } catch (err) {
    console.error(`\nCould not reset the database: ${err.message}\n`)
    process.exit(1)
  }
}
