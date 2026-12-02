-- Bus Ticketing System schema (Postgres)

CREATE TABLE IF NOT EXISTS users (
  id              SERIAL PRIMARY KEY,
  name            TEXT NOT NULL,
  email           TEXT NOT NULL UNIQUE,
  mobile          TEXT,
  password_hash   TEXT NOT NULL,
  role            TEXT NOT NULL CHECK (role IN ('passenger', 'admin', 'conductor')),
  active          BOOLEAN NOT NULL DEFAULT TRUE,
  failed_attempts INT NOT NULL DEFAULT 0,
  locked_until    TIMESTAMPTZ,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS buses (
  id        SERIAL PRIMARY KEY,
  plate_no  TEXT NOT NULL UNIQUE,
  type      TEXT NOT NULL CHECK (type IN ('Regular', 'Aircon', 'Deluxe')),
  seats     INT NOT NULL CHECK (seats BETWEEN 10 AND 60)
);

CREATE TABLE IF NOT EXISTS routes (
  id           SERIAL PRIMARY KEY,
  origin       TEXT NOT NULL,
  destination  TEXT NOT NULL,
  fare         NUMERIC(10, 2) NOT NULL CHECK (fare > 0),
  UNIQUE (origin, destination)
);

CREATE TABLE IF NOT EXISTS trips (
  id            SERIAL PRIMARY KEY,
  route_id      INT NOT NULL REFERENCES routes(id),
  bus_id        INT NOT NULL REFERENCES buses(id),
  conductor_id  INT NOT NULL REFERENCES users(id),
  departure_at  TIMESTAMPTZ NOT NULL,
  status        TEXT NOT NULL DEFAULT 'scheduled' CHECK (status IN ('scheduled', 'departed', 'cancelled'))
);

-- pending   = online payment not finished yet (seats held)
-- reserved  = pay at the counter (seats booked)
-- paid      = paid (seats booked)
-- completed = trip departed
CREATE TABLE IF NOT EXISTS bookings (
  id              SERIAL PRIMARY KEY,
  ref_no          TEXT NOT NULL UNIQUE,
  user_id         INT NOT NULL REFERENCES users(id),
  trip_id         INT NOT NULL REFERENCES trips(id),
  status          TEXT NOT NULL CHECK (status IN ('pending', 'reserved', 'paid', 'cancelled', 'completed')),
  payment_method  TEXT CHECK (payment_method IN ('gcash', 'card', 'counter')),
  total           NUMERIC(10, 2) NOT NULL DEFAULT 0,
  amount_paid     NUMERIC(10, 2) NOT NULL DEFAULT 0,
  refund_amount   NUMERIC(10, 2) NOT NULL DEFAULT 0,
  refund_status   TEXT NOT NULL DEFAULT 'none' CHECK (refund_status IN ('none', 'pending', 'released')),
  cancel_reason   TEXT,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  paid_at         TIMESTAMPTZ,
  cancelled_at    TIMESTAMPTZ
);

-- One row per seat per trip. The status is how double booking is prevented (Figure C4).
CREATE TABLE IF NOT EXISTS trip_seats (
  trip_id     INT NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
  seat_no     INT NOT NULL,
  status      TEXT NOT NULL DEFAULT 'available' CHECK (status IN ('available', 'held', 'booked', 'boarded')),
  held_by     INT REFERENCES users(id),
  held_until  TIMESTAMPTZ,
  booking_id  INT REFERENCES bookings(id),
  PRIMARY KEY (trip_id, seat_no)
);

CREATE TABLE IF NOT EXISTS booking_passengers (
  id                   SERIAL PRIMARY KEY,
  booking_id           INT NOT NULL REFERENCES bookings(id) ON DELETE CASCADE,
  seat_no              INT NOT NULL,
  name                 TEXT NOT NULL,
  discount_type        TEXT NOT NULL DEFAULT 'none' CHECK (discount_type IN ('none', 'student', 'senior', 'pwd')),
  base_fare            NUMERIC(10, 2) NOT NULL,
  fare                 NUMERIC(10, 2) NOT NULL,
  boarded              BOOLEAN NOT NULL DEFAULT FALSE,
  boarded_at           TIMESTAMPTZ,
  fare_diff_collected  NUMERIC(10, 2) NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS searches (
  id           SERIAL PRIMARY KEY,
  user_id      INT REFERENCES users(id) ON DELETE SET NULL,
  origin       TEXT NOT NULL,
  destination  TEXT NOT NULL,
  travel_date  DATE NOT NULL,
  passengers   INT NOT NULL,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS notifications (
  id          SERIAL PRIMARY KEY,
  user_id     INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  message     TEXT NOT NULL,
  is_read     BOOLEAN NOT NULL DEFAULT FALSE,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_trips_departure ON trips (departure_at);
CREATE INDEX IF NOT EXISTS idx_bookings_trip ON bookings (trip_id);
CREATE INDEX IF NOT EXISTS idx_bookings_user ON bookings (user_id);
CREATE INDEX IF NOT EXISTS idx_trip_seats_held ON trip_seats (held_until) WHERE status = 'held';
CREATE INDEX IF NOT EXISTS idx_bookings_status ON bookings (status);
