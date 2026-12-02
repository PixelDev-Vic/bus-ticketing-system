// Figure C1 steps (2)–(5): search results, "No trips found" with nearby dates, "Select Seats".
import { useEffect, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import api, { readError } from '../../lib/api'
import { useAuthStore } from '../../store/authStore'
import { useBookingStore } from '../../store/bookingStore'
import PageHeader from '../../components/layout/PageHeader'
import SearchForm from '../../components/SearchForm'
import TripCard from '../../components/ui/TripCard'
import Button from '../../components/ui/Button'
import { EmptyState, Loading, Notice } from '../../components/ui/Feedback'
import { BusIcon, CalendarIcon } from '../../components/icons'
import { dayLabel } from '../../lib/format'

export default function SearchResults() {
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const user = useAuthStore((s) => s.user)
  const setSearch = useBookingStore((s) => s.setSearch)
  const chooseTrip = useBookingStore((s) => s.chooseTrip)
  const [state, setState] = useState({ loading: true, trips: [], nearby: [], error: null })
  const [editing, setEditing] = useState(false)

  const search = {
    origin: params.get('origin') || '',
    destination: params.get('destination') || '',
    date: params.get('date') || '',
    passengers: Number(params.get('passengers')) || 1,
  }
  const key = params.toString()

  useEffect(() => {
    let active = true
    setState((s) => ({ ...s, loading: true, error: null }))
    setSearch(search)
    api
      .get('/trips', { params: search })
      .then(({ data }) => active && setState({ loading: false, trips: data.trips, nearby: data.nearby, error: null }))
      .catch((err) => active && setState({ loading: false, trips: [], nearby: [], error: readError(err).message }))
    return () => {
      active = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])

  // Logged in? → seat map. Not logged in → Login, then back to the seat map (Figure A step 4).
  const selectTrip = (trip) => {
    chooseTrip(trip)
    const to = `/trips/${trip.id}/seats`
    if (!user) navigate('/login', { state: { from: to } })
    else navigate(to)
  }

  const tryDate = (date) => navigate(`/search?${new URLSearchParams({ ...search, date })}`)

  return (
    <div className="page">
      <PageHeader
        title={`${search.origin} → ${search.destination}`}
        subtitle={`${search.date ? dayLabel(search.date) : ''} · ${search.passengers} passenger${search.passengers > 1 ? 's' : ''}`}
        back="/"
        actions={{
          desktop: (
            <Button variant="secondary" onClick={() => setEditing((v) => !v)}>
              {editing ? 'Close' : 'Change search'}
            </Button>
          ),
        }}
      />

      <div className="mb-6 md:hidden">
        <Button variant="secondary" className="w-full" onClick={() => setEditing((v) => !v)}>
          {editing ? 'Close' : 'Change search'}
        </Button>
      </div>

      {editing && (
        <div className="card mb-6 p-5">
          <SearchForm layout="stack" id="search-edit" />
        </div>
      )}

      {state.loading && <Loading label="Finding trips with free seats…" />}
      {state.error && <Notice tone="error">{state.error}</Notice>}

      {!state.loading && !state.error && state.trips.length > 0 && (
        <div className="stagger grid gap-4">
          <p className="text-sm font-medium text-muted">
            {state.trips.length} trip{state.trips.length > 1 ? 's' : ''} with at least {search.passengers} free seat
            {search.passengers > 1 ? 's' : ''}
          </p>
          {state.trips.map((t) => (
            <TripCard key={t.id} trip={t} onSelect={selectTrip} />
          ))}
        </div>
      )}

      {!state.loading && !state.error && state.trips.length === 0 && (
        <div className="card">
          <EmptyState
            icon={BusIcon}
            title="No trips found"
            action={
              <Button variant="secondary" onClick={() => setEditing(true)}>
                Change search
              </Button>
            }
          >
            There are no more trips on this date with {search.passengers} free seat{search.passengers > 1 ? 's' : ''}.
            {state.nearby.length > 0 ? ' These nearby dates have seats:' : ' Try another date or route.'}
          </EmptyState>
          {state.nearby.length > 0 && (
            <div className="flex flex-wrap justify-center gap-2 px-6 pb-10">
              {state.nearby.map((n) => (
                <button
                  key={n.date}
                  onClick={() => tryDate(n.date)}
                  className="flex items-center gap-2 rounded-full border border-line bg-white px-4 py-2 text-sm font-semibold hover:border-brand-300 hover:text-brand-700"
                >
                  <CalendarIcon size={16} /> {dayLabel(n.date)} · {n.trips} trip{n.trips > 1 ? 's' : ''}
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
