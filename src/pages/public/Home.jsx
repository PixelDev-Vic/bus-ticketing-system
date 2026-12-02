// Home page + search form (Figure A step 1, Figure C1 step 1).
// Phone: app-style home. Desktop: landing page with a gradient hero.
import { useEffect, useMemo } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import SearchForm, { useRoutes } from '../../components/SearchForm'
import Button from '../../components/ui/Button'
import {
  ArrowRightUpIcon,
  BellIcon,
  CheckCircleIcon,
  ClockCircleIcon,
  MapPointIcon,
  QrCodeIcon,
  ShieldCheckIcon,
  TicketIcon,
  UserIdIcon,
  WalletMoneyIcon,
} from '../../components/icons'
import { useAuthStore } from '../../store/authStore'
import { useBookingStore } from '../../store/bookingStore'
import { peso, todayManila } from '../../lib/format'
import Chip from '../../components/ui/Chip'

function useQuickSearch() {
  const navigate = useNavigate()
  const setSearch = useBookingStore((s) => s.setSearch)
  const passengers = useBookingStore((s) => s.search.passengers)
  return (route) => {
    const search = {
      origin: route.origin,
      destination: route.destination,
      date: todayManila(),
      passengers: passengers || 1,
    }
    setSearch(search)
    navigate(`/search?${new URLSearchParams(search)}`)
  }
}

// Decorative ticket stubs floating over the hero (like the reference's floating cards).
function HeroTickets() {
  return (
    <div className="relative mx-auto mt-12 grid max-w-4xl grid-cols-3 items-end gap-6">
      <div className="float-in card p-4 [--tilt:-4deg]" style={{ animationDelay: '150ms' }}>
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-muted">Seat hold</span>
          <span className="rounded-full bg-brand-100 px-2 py-0.5 text-[11px] font-bold text-brand-800">09:58 left</span>
        </div>
        <div className="mt-3 flex gap-1.5">
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <span
              key={i}
              className={`h-7 flex-1 rounded-t-lg rounded-b-sm ${i === 2 || i === 3 ? 'bg-brand-500' : 'bg-brand-50'}`}
            />
          ))}
        </div>
        <p className="mt-3 text-sm font-bold">Seats 14 & 15</p>
      </div>

      <div className="float-in card relative -mb-6 p-5 shadow-(--shadow-float)">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold text-muted">E-ticket</p>
            <p className="font-extrabold tracking-wide">BT-7K2Q9M</p>
          </div>
          <span className="grid size-12 place-items-center rounded-xl bg-ink text-white">
            <QrCodeIcon size={28} />
          </span>
        </div>
        <div className="my-4 border-t-2 border-dashed border-line" />
        <div className="flex items-end justify-between">
          <div>
            <p className="text-lg font-extrabold">Tanza → Cubao</p>
            <p className="text-xs text-muted">Aircon · 7:00 AM</p>
          </div>
          <p className="text-lg font-extrabold text-brand-700">₱150.00</p>
        </div>
      </div>

      <div className="float-in card p-4 [--tilt:4deg]" style={{ animationDelay: '300ms' }}>
        <div className="flex items-center gap-3">
          <span className="grid size-10 place-items-center rounded-full bg-emerald-100 text-emerald-700">
            <CheckCircleIcon size={22} />
          </span>
          <div>
            <p className="text-sm font-bold">Boarded</p>
            <p className="text-xs text-muted">QR checked by conductor</p>
          </div>
        </div>
        <div className="mt-3 flex gap-2">
          <span className="tag">Student −20%</span>
          <span className="tag">Seat 15</span>
        </div>
      </div>
    </div>
  )
}

function RouteCard({ route, featured, onPick }) {
  if (featured) {
    return (
      <button
        onClick={() => onPick(route)}
        className="press hero-gradient relative w-full overflow-hidden rounded-(--radius-card) p-5 text-left text-white shadow-(--shadow-float)"
      >
        <div className="flex items-start gap-4">
          <span className="grid size-14 shrink-0 place-items-center rounded-full bg-ink/90 ring-4 ring-white/25">
            <MapPointIcon size={26} />
          </span>
          <div>
            <p className="text-sm text-white/90">Most booked route</p>
            <p className="text-lg font-bold">
              {route.origin} → {route.destination}
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              {['Aircon', 'Daily trips', 'Seat picker'].map((t) => (
                <span
                  key={t}
                  className="rounded-lg border border-white/30 bg-white/15 px-2.5 py-1 text-[11px] font-semibold"
                >
                  {t}
                </span>
              ))}
            </div>
          </div>
        </div>
        <div className="mt-6 flex items-end justify-between">
          <p className="text-xl font-extrabold">
            {peso(route.fare)}
            <span className="text-xs font-medium text-white/90"> /seat</span>
          </p>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-4 py-2 text-sm font-semibold text-ink shadow-md">
            View trips <ArrowRightUpIcon size={16} />
          </span>
        </div>
      </button>
    )
  }
  return (
    <button
      onClick={() => onPick(route)}
      className="press card flex w-full items-center gap-4 p-5 text-left hover:border-brand-200"
    >
      <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-gradient-to-b from-brand-500 to-brand-700 text-white">
        <TicketIcon size={24} />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-xs text-muted">From {route.origin}</p>
        <p className="truncate font-bold">{route.destination}</p>
      </div>
      <p className="font-extrabold text-brand-700">{peso(route.fare)}</p>
    </button>
  )
}

const STEPS = [
  {
    icon: MapPointIcon,
    title: 'Search your trip',
    text: 'Pick where you leave from, where you are going, the date and how many are travelling.',
  },
  {
    icon: ClockCircleIcon,
    title: 'Choose seats and pay',
    text: 'Your seats are held for 10 minutes while you pay with GCash or card, or reserve and pay at the terminal.',
  },
  { icon: QrCodeIcon, title: 'Show your QR', text: 'The conductor scans your e-ticket at the terminal and you board.' },
]

export default function Home() {
  const user = useAuthStore((s) => s.user)
  const routes = useRoutes()
  const quickSearch = useQuickSearch()
  const [params] = useSearchParams()
  const setSearch = useBookingStore((s) => s.setSearch)
  const origin = useBookingStore((s) => s.search.origin)

  // The "Book a trip" button jumps to the search form.
  useEffect(() => {
    if (params.get('book')) document.getElementById('search')?.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }, [params])

  const popular = useMemo(() => routes.filter((r) => r.origin === 'Tanza'), [routes])
  const featured = popular.find((r) => r.destination === 'Cubao') || popular[0]
  const origins = [...new Set(routes.map((r) => r.origin))]

  return (
    <>
      {/* ---------- Phone ---------- */}
      <div className="page md:hidden">
        <div className="flex items-center justify-between">
          <Link
            to={user ? '/profile' : '/login'}
            className="grid size-12 place-items-center rounded-full bg-ink text-base font-bold text-white ring-4 ring-white"
            aria-label={user ? 'Profile' : 'Login'}
          >
            {user ? user.name.charAt(0) : <UserIdIcon size={22} />}
          </Link>
          <div className="text-center">
            <p className="text-xs font-medium text-muted">Your terminal</p>
            <p className="flex items-center gap-1 text-sm font-bold">
              <MapPointIcon size={16} className="text-brand-600" /> Tanza, Cavite
            </p>
          </div>
          <Link
            to="/dashboard"
            className="grid size-12 place-items-center rounded-full bg-white shadow-(--shadow-card)"
            aria-label="Notices"
          >
            <BellIcon size={22} />
          </Link>
        </div>

        <h1 className="mt-6 text-2xl leading-tight font-extrabold tracking-tight">
          {user ? `Hi ${user.name.split(' ')[0]}, where to?` : 'Where are you going?'}
        </h1>

        <div className="chip-row mt-1">
          {['', ...origins].map((o) => (
            <Chip key={o || 'all'} active={origin === o} onClick={() => setSearch({ origin: o, destination: '' })}>
              {o ? `From ${o}` : 'All terminals'}
            </Chip>
          ))}
        </div>

        <div className="card mt-4 p-5">
          <SearchForm routes={routes} />
        </div>

        {featured && (
          <>
            <div className="mt-8 mb-3 flex items-center justify-between">
              <h2 className="text-lg font-bold">Suggested routes</h2>
              <span className="text-sm font-semibold text-brand-600">Today</span>
            </div>
            <div className="relative">
              <div className="absolute inset-x-5 -top-2 h-8 rounded-(--radius-card) bg-brand-300/50" />
              <RouteCard route={featured} featured onPick={quickSearch} />
            </div>
            <h2 className="mt-8 mb-3 text-lg font-bold">All routes from Tanza</h2>
            <div className="stagger grid gap-3">
              {popular
                .filter((r) => r !== featured)
                .map((r) => (
                  <RouteCard key={r.destination} route={r} onPick={quickSearch} />
                ))}
            </div>
          </>
        )}
      </div>

      {/* ---------- Desktop ---------- */}
      <div className="hidden md:block">
        <section className="page">
          <div className="hero-gradient relative overflow-hidden rounded-[40px] px-10 pt-16 pb-24 text-center text-white">
            <p className="mx-auto inline-flex items-center gap-2 rounded-full border border-white/30 bg-white/15 px-3 py-1 text-xs font-semibold">
              <ShieldCheckIcon size={14} /> Seats are held for you while you pay — no double booking
            </p>
            <h1 className="mx-auto mt-5 max-w-3xl text-5xl leading-[1.08] font-extrabold tracking-tight">
              Book your bus seat from Tanza <span className="text-brand-100">before you leave the house</span>
            </h1>
            <p className="mx-auto mt-4 max-w-xl text-lg text-white/90">
              Trips to PITX, Cubao, Tagaytay and Baguio. Pick your seat, pay online or at the terminal, and board with a
              QR code.
            </p>
            <HeroTickets />
          </div>
          <div className="relative z-10 mx-auto -mt-14 max-w-5xl">
            <div className="glass rounded-[28px] p-5 shadow-(--shadow-float)">
              <SearchForm layout="bar" routes={routes} id="search-desktop" />
            </div>
          </div>
        </section>

        {popular.length > 0 && (
          <section className="page mt-20">
            <div className="flex items-end justify-between">
              <h2 className="text-3xl font-extrabold tracking-tight">
                Routes from <span className="text-brand-600">Tanza terminal</span>
              </h2>
              <p className="text-sm text-muted">Fares per seat. Student, Senior and PWD get 20% off.</p>
            </div>
            <div className="mt-8 grid grid-cols-3 gap-5">
              {featured && <RouteCard route={featured} featured onPick={quickSearch} />}
              <div className="stagger col-span-2 grid grid-cols-2 content-start gap-5">
                {popular
                  .filter((r) => r !== featured)
                  .map((r) => (
                    <div key={r.destination} className="last:odd:col-span-2">
                      <RouteCard route={r} onPick={quickSearch} />
                    </div>
                  ))}
              </div>
            </div>
          </section>
        )}

        <section className="page mt-24">
          <h2 className="text-center text-3xl font-extrabold tracking-tight">
            From search to boarding <span className="text-brand-600">in three steps</span>
          </h2>
          <ol className="mt-10 grid grid-cols-3 gap-5">
            {STEPS.map((s, i) => (
              <li key={s.title} className="card p-6">
                <div className="flex items-center justify-between">
                  <span className="grid size-12 place-items-center rounded-2xl bg-brand-50 text-brand-600">
                    <s.icon size={24} />
                  </span>
                  <span className="text-sm font-bold text-brand-300">Step {i + 1}</span>
                </div>
                <h3 className="mt-5 text-lg font-bold">{s.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted">{s.text}</p>
              </li>
            ))}
          </ol>
        </section>

        <section className="page mt-24 grid grid-cols-2 items-center gap-10">
          <div>
            <h2 className="text-3xl font-extrabold tracking-tight">
              Fair fares and <span className="text-brand-600">clear refunds</span>
            </h2>
            <ul className="mt-6 space-y-4 text-base">
              {[
                [
                  UserIdIcon,
                  'Student, Senior citizen and PWD fares are 20% off. Bring your ID — the conductor checks it at boarding.',
                ],
                [
                  WalletMoneyIcon,
                  'Pay with GCash or card, or reserve and pay at the terminal counter up to 1 hour before departure.',
                ],
                [
                  ClockCircleIcon,
                  'Cancel 24 hours or more before departure for an 80% refund. Later cancellations are not refunded.',
                ],
              ].map(([Icon, text]) => (
                <li key={text} className="flex gap-3">
                  <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-white text-brand-600 shadow-sm">
                    <Icon size={20} />
                  </span>
                  <span className="pt-2 text-muted">{text}</span>
                </li>
              ))}
            </ul>
          </div>
          <div className="card p-6">
            <div className="flex items-center justify-between">
              <p className="font-bold">Fare for 2 passengers</p>
              <span className="text-sm text-muted">Tanza → Cubao</span>
            </div>
            <div className="mt-4 space-y-3 text-sm">
              <div className="flex justify-between rounded-2xl bg-mist px-4 py-3">
                <span>Regular · Seat 14</span>
                <span className="font-semibold">₱150.00</span>
              </div>
              <div className="flex justify-between rounded-2xl bg-mist px-4 py-3">
                <span>Student · Seat 15</span>
                <span className="font-semibold">₱120.00</span>
              </div>
              <div className="flex justify-between px-4 pt-2 text-base font-extrabold">
                <span>Total</span>
                <span className="text-brand-700">₱270.00</span>
              </div>
            </div>
          </div>
        </section>

        <section className="page mt-24">
          <div className="hero-gradient rounded-[40px] px-10 py-16 text-center text-white">
            <h2 className="text-4xl font-extrabold tracking-tight">Your seat is waiting</h2>
            <p className="mx-auto mt-3 max-w-md text-white/90">
              Check today's trips and lock in a seat in under five minutes.
            </p>
            <div className="mt-8 flex justify-center gap-3">
              <Button
                variant="secondary"
                size="lg"
                onClick={() =>
                  document.getElementById('search-desktop')?.scrollIntoView({ behavior: 'smooth', block: 'center' })
                }
              >
                Search trips
              </Button>
              {!user && (
                <Button variant="dark" size="lg" to="/register">
                  Create account
                </Button>
              )}
            </div>
          </div>
        </section>
      </div>
    </>
  )
}
