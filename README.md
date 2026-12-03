# Southline Express Transit — Bus Ticketing System

DCIT 26 Final Laboratory · Cavite State University – Tanza Campus.
A React website built from the approved system flowchart in [`docs/flowchart.pdf`](docs/flowchart.pdf).

Passengers search trips from Tanza, pick seats on a seat map, pay (simulated GCash/card) or reserve and pay
at the terminal, and board with a QR e-ticket. The admin manages buses, routes, trips, bookings, users and
reports. The conductor scans tickets and boards passengers.

## Users and what they can do

| User | Can do |
| --- | --- |
| Passenger | Register, log in, search trips, select seats (held 10 min), pay or reserve, view e-ticket with QR, My Bookings, cancel (80% refund if 24+ hours before departure), profile |
| Admin | Dashboard (today's trips, seats sold, sales), manage buses / routes and fares / trips, bookings list with counter payment, refund release and trip cancellation (100% refund + notice), add conductors and deactivate accounts, sales and occupancy reports |
| Conductor | Today's assigned trips, passenger list, scan QR or type reference no., check ID for discounted fares and collect the difference, mark passengers boarded, mark trip departed |

Demo accounts (password for all: `password123`): `juan@busticket.ph` (passenger), `admin@busticket.ph` (admin),
`maria@busticket.ph` (conductor). They are listed on the Login page while developing. On the live site they are hidden so strangers cannot sign in as admin; set `VITE_SHOW_DEMO=true` in Vercel to show them during the presentation.

## Run it locally

Needs [Node.js](https://nodejs.org) 20.19 or newer (22 LTS recommended). Check with `node -v`.

```bash
npm install
npm run dev
```

Open http://localhost:5173. With no `DATABASE_URL`, the API uses a built-in local Postgres (PGlite, stored in
`.pglite/`) and fills it with demo data on first start.

**Reset the demo data:** stop `npm run dev` with Ctrl+C first, then run `npm run db:seed`, then `npm run dev` again.
The reset rebuilds the local database from scratch, so it also fixes it if it ever gets damaged. The sample
bookings are dated around the day of the reset, so reset on the morning of the demo.

**Works offline.** After `npm install` (needs internet once), the local version needs no internet: the database,
font, icons and QR code are all part of the app. Leave `DATABASE_URL` empty in `.env` so it uses the local database.

## Deploy on Vercel

1. Create a free Postgres database on [Neon](https://neon.tech) (or add Neon from the Vercel Storage tab) and copy its connection string.
2. Push this folder to a GitHub repository and import it in Vercel. The framework is detected as Vite.
3. In Vercel → Project → Settings → Environment Variables, add `DATABASE_URL` (the Neon string) and `JWT_SECRET` (any long random text). The API refuses to start without `JWT_SECRET`.
4. Load the demo data into Neon once from your computer: put `DATABASE_URL=...` in a `.env` file here, then run `npm run db:seed`.
5. Deploy, open the Vercel URL, and refresh a deep link such as `/my-bookings` to confirm it loads (handled by `vercel.json`).

## Flowchart → code

| Figure | Where |
| --- | --- |
| A. Passenger flow | `src/pages/public/*`, `src/pages/passenger/*` |
| B. Login and authentication (5-try lock, role redirect) | `src/pages/public/Login.jsx`, `Register.jsx`, `server/routes/auth.js` |
| C1. Search trips (field checks, nearby dates) | `src/components/SearchForm.jsx`, `src/pages/public/SearchResults.jsx`, `server/routes/trips.js` |
| C2. Seat selection, booking, payment (10-min hold, 20% discount) | `SeatSelect.jsx`, `Checkout.jsx`, `ETicket.jsx`, `server/routes/trips.js`, `server/routes/bookings.js` |
| C3. Cancellation and refund | `MyBookings.jsx`, `server/routes/bookings.js` |
| C4. Seat status (Available → Held → Booked → Boarded) | `trip_seats` table in `server/sql/schema.sql`, `server/rules.js` (`runExpiry`) |
| D1 / D1-a / D1-b. Admin | `src/pages/admin/*`, `src/components/ResourcePage.jsx`, `server/routes/admin.js` |
| D2. Conductor boarding | `src/pages/conductor/ConductorPage.jsx`, `src/components/QrScanner.jsx`, `server/routes/conductor.js` |
| E. Navigation | `src/App.jsx`, `src/components/layout/*` |

## React technologies

| Technology | Used for | Example files |
| --- | --- | --- |
| React Hooks | Component state, forms, loading data, timers (`useState`, `useEffect`, `useMemo`, `useCallback`, `useRef`, `useId`) | `Checkout.jsx`, `Countdown.jsx`, `SeatSelect.jsx` |
| React Router DOM | Pages, navigation, protected routes by role, URL search params | `App.jsx`, `ProtectedRoute.jsx`, `SearchResults.jsx` |
| Zustand | Global state: login session (`authStore`) and the booking in progress (`bookingStore`) | `src/store/*` |
| Axios | All HTTP calls to the API, token interceptor, error handling | `src/lib/api.js` |
| Tailwind CSS | Styling, design tokens, responsive phone/desktop layouts | `src/index.css`, every component |

Backend: Express (as one Vercel serverless function in `api/index.js`) + Postgres (Neon). Data flow:
React page → Axios → `/api/...` → Express route → Postgres → JSON → Zustand/React state → UI.

## Presentation demo script

Follows the flowchart in order. Every step names the account, what to click, and the decision point it shows.
On demo morning: stop the app (Ctrl+C), run `npm run db:seed`, then `npm run dev`, so the data is clean and dated
today. All passwords: `password123`.

**1. Figure B — Login and authentication (any account)**
- Log in with both fields empty → "Email is required" / "Password is required" (*both fields filled?*).
- Wrong password → "Invalid email or password. 4 tries left." Five wrong tries → login locked for 5 minutes (*5th failed try?*).
- Register a new passenger with an email already used → "This email is already registered" (*valid and email not used yet?*), then a new email → back to Login.
- Log in as each role → passenger dashboard, admin dashboard or conductor page (*role?*).

**2. Figures A, C1 — Search (passenger `juan@busticket.ph`)**
- Home → search with a field empty → it is highlighted (*all fields filled?*).
- Pick a date more than 30 days ahead → "Invalid travel date" (*date is today up to 30 days?*).
- Search a date with no trips left → "No trips found" with nearby dates to click (*trip with free seats ≥ passengers?*).
- Search Tanza → Cubao for tomorrow, 2 passengers → trip cards show time, bus type, fare, seats left.

**3. Figures C2, C4 — Seats, booking, payment (passenger)**
- Select seats → press Hold with 1 seat → "Select 2 seats" (*seats picked = passengers?*). Pick 2 → seats are held, 10-minute timer starts.
- Set one passenger to Student → total drops by 20% (*Student, Senior or PWD?*).
- Choose GCash → "Simulate failed payment" → error, timer keeps running (*paid before timer ends?*). Then Pay → e-ticket with QR and reference no.
- Book again with "Pay at terminal" → status Reserved, pay at the counter 1 hour before departure (*payment method?*).

**4. Figure C3 — Cancellation and refund (passenger → My Bookings)**
- Completed tab → Cancel → "cannot be cancelled" (*trip not yet departed and not used?*).
- Upcoming booking 24+ hours away → Cancel → dialog shows the 80% refund → confirm (*24+ hours before departure?*). "Keep booking" shows the No branch.

**5. Figures D1, D1-a, D1-b — Admin (`admin@busticket.ph`)**
- Dashboard: today's trips, seats sold, sales.
- Buses: add with an empty plate → error; add a duplicate plate → "already registered" (*plate no. unique?*); delete a bus in use → "cannot be deleted" (*used by an upcoming trip?*).
- Trips: add a trip with a busy bus/conductor → "another trip within 3 hours" (*bus and conductor free at that time?*).
- Bookings: filter "Reserved" → Mark paid with less money → stays Reserved; full amount → Paid (*paid in full?*). Filter "Refund requests" → Release refund. Pick a trip → Cancel this trip → 100% refund and passenger notices.
- Users: add a conductor, deactivate an account. Reports: sales and occupancy per route and date.

**6. Figure D2 — Conductor (`maria@busticket.ph`)**
- Today's assigned trip and passenger list.
- Type `BT-NOPE00` → "Invalid ticket" (*ticket found and for this trip?*).
- Type a reference from the list → for a discounted passenger, leave "Valid ID shown" unticked → fare difference to collect (*valid Student/Senior/PWD ID shown?*) → Mark boarded.
- Check the same reference again → "Ticket not usable: already boarded" (*paid and not yet boarded?*). Mark departed.

**7. Figure E and data flow**
- Show the menu bar (Home, Dashboard, Logout) and that `*` pages send guests to Login.
- Data flow: React page → Axios (`src/lib/api.js`) → Express route (`server/routes/*`) → Postgres → JSON back → Zustand / React state → screen. Use the "React technologies" table above for where each technology is used.
