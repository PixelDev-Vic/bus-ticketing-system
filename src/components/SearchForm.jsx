// Figure C1 step (1): origin, destination, travel date, no. of passengers + the three checks.
import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import api from '../lib/api'
import { useBookingStore } from '../store/bookingStore'
import { todayManila, addDays } from '../lib/format'
import { SelectField, TextField } from './ui/Field'
import Button from './ui/Button'
import { MagnifierIcon, MapPointIcon, TransferHorizontalIcon, UsersGroupRoundedIcon } from './icons'

export function useRoutes() {
  const [routes, setRoutes] = useState([])
  useEffect(() => {
    api
      .get('/trips/locations')
      .then((r) => setRoutes(r.data))
      .catch(() => setRoutes([]))
  }, [])
  return routes
}

export function validateSearch(s) {
  const errors = {}
  if (!s.origin) errors.origin = 'Choose where you leave from.'
  if (!s.destination) errors.destination = 'Choose where you are going.'
  if (!s.date) errors.date = 'Choose a travel date.'
  if (!(Number(s.passengers) >= 1)) errors.passengers = 'At least 1 passenger.'
  if (Object.keys(errors).length) return errors
  if (s.origin === s.destination) return { destination: 'Choose another destination.' }
  const today = todayManila()
  if (s.date < today || s.date > addDays(today, 30))
    return { date: 'Invalid travel date. Pick a date from today up to 30 days ahead.' }
  if (Number(s.passengers) > 10) return { passengers: 'Up to 10 seats per booking.' }
  return null
}

// Phone layout: From and To in one box, with the swap button sitting on the divider.
function RouteBox({ form, errors, origins, destinations, update, onSwap }) {
  // The dropdown covers the whole row, so tapping anywhere on "From" or "To" opens it.
  const row = (label, key, placeholder, options) => (
    <div className="relative h-[60px]">
      <MapPointIcon size={20} className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-muted" />
      <span className="pointer-events-none absolute top-2.5 left-12 text-[11px] font-semibold text-muted">{label}</span>
      <select
        aria-label={label}
        value={form[key]}
        onChange={update(key)}
        aria-invalid={Boolean(errors[key])}
        className="absolute inset-0 w-full cursor-pointer appearance-none truncate bg-transparent pt-5 pr-16 pl-12 text-base font-semibold text-ink outline-none"
      >
        <option value="">{placeholder}</option>
        {options.map((o) => (
          <option key={o}>{o}</option>
        ))}
      </select>
    </div>
  )
  const message = errors.origin || errors.destination
  return (
    <div className="col-span-2">
      <div
        className={`relative rounded-2xl border bg-white transition focus-within:border-brand-400 focus-within:ring-4 focus-within:ring-brand-100 ${
          message ? 'border-red-400 bg-red-50/40' : 'border-line'
        }`}
      >
        {row('From', 'origin', 'Leaving from', origins)}
        <div className="mr-16 ml-12 border-t border-dashed border-line" />
        {row('To', 'destination', 'Going to', destinations)}
        <button
          type="button"
          onClick={onSwap}
          aria-label="Swap origin and destination"
          className="absolute top-1/2 right-3 grid size-11 -translate-y-1/2 place-items-center rounded-full bg-gradient-to-b from-brand-500 to-brand-700 text-white shadow-(--shadow-button)"
        >
          <TransferHorizontalIcon size={20} className="rotate-90" />
        </button>
      </div>
      {message && <p className="mt-1.5 text-sm font-medium text-red-600">{message}</p>}
    </div>
  )
}

export default function SearchForm({ layout = 'stack', routes: given, id = 'search' }) {
  const navigate = useNavigate()
  const stored = useBookingStore((s) => s.search)
  const setSearch = useBookingStore((s) => s.setSearch)
  const fetched = useRoutes()
  const routes = given || fetched
  const [form, setForm] = useState(stored)
  const [errors, setErrors] = useState({})

  // Keep the form in step when a route chip or "nearby date" fills the store.
  useEffect(() => setForm(stored), [stored])

  const origins = useMemo(() => [...new Set(routes.map((r) => r.origin))], [routes])
  const destinations = useMemo(
    () => [...new Set(routes.filter((r) => !form.origin || r.origin === form.origin).map((r) => r.destination))],
    [routes, form.origin],
  )

  const update = (key) => (e) => {
    setForm((f) => ({ ...f, [key]: e.target.value }))
    setErrors((er) => ({ ...er, [key]: undefined }))
  }

  const swap = () => setForm((f) => ({ ...f, origin: f.destination, destination: f.origin }))

  const submit = (e) => {
    e.preventDefault()
    const problems = validateSearch(form)
    if (problems) {
      setErrors(problems)
      return
    }
    const search = { ...form, passengers: Number(form.passengers) }
    setSearch(search)
    navigate(`/search?${new URLSearchParams(search)}`)
  }

  const wide = layout === 'bar'
  const from = (
    <SelectField
      label="From"
      icon={<MapPointIcon size={20} />}
      value={form.origin}
      onChange={update('origin')}
      error={errors.origin}
    >
      <option value="">Leaving from</option>
      {origins.map((o) => (
        <option key={o}>{o}</option>
      ))}
    </SelectField>
  )
  const to = (
    <SelectField
      label="To"
      icon={<MapPointIcon size={20} />}
      value={form.destination}
      onChange={update('destination')}
      error={errors.destination}
    >
      <option value="">Going to</option>
      {destinations.map((d) => (
        <option key={d}>{d}</option>
      ))}
    </SelectField>
  )
  const swapButton = (
    <button
      type="button"
      onClick={swap}
      aria-label="Swap origin and destination"
      className={`size-11 place-items-center rounded-full border border-line bg-white text-brand-600 shadow-sm hover:bg-brand-50 ${
        wide ? 'mt-7 hidden lg:grid' : ''
      }`}
    >
      <TransferHorizontalIcon size={20} />
    </button>
  )
  return (
    <form onSubmit={submit} noValidate id={id}>
      <div
        className={
          wide
            ? 'grid grid-cols-2 items-start gap-3 lg:grid-cols-[1.2fr_auto_1.2fr_1fr_0.6fr_auto]'
            : 'grid grid-cols-[1.5fr_1fr] gap-3'
        }
      >
        {wide ? (
          <>
            {from}
            {swapButton}
            {to}
          </>
        ) : (
          <RouteBox
            form={form}
            errors={errors}
            origins={origins}
            destinations={destinations}
            update={update}
            onSwap={swap}
          />
        )}

        <TextField
          label="Travel date"
          type="date"
          min={todayManila()}
          max={addDays(todayManila(), 30)}
          value={form.date}
          onChange={update('date')}
          error={errors.date}
        />
        <TextField
          label="Passengers"
          type="number"
          min={1}
          max={10}
          inputMode="numeric"
          icon={<UsersGroupRoundedIcon size={20} />}
          value={form.passengers}
          onChange={update('passengers')}
          error={errors.passengers}
        />
        <Button type="submit" size="lg" className={wide ? 'col-span-2 h-12 lg:col-span-1 lg:mt-7' : 'col-span-2 mt-1'}>
          <MagnifierIcon size={20} /> Search trips
        </Button>
      </div>
    </form>
  )
}
