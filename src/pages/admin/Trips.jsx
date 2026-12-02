// D1-a: manage trip schedules. A trip needs an existing bus, route and conductor,
// and the bus and conductor must be free at that time.
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import api from '../../lib/api'
import ResourcePage from '../../components/ResourcePage'
import { SelectField, TextField } from '../../components/ui/Field'
import { StatusBadge } from '../../components/ui/Feedback'
import { CalendarIcon, ClipboardListIcon } from '../../components/icons'
import { dateTime, fromLocalInput, toLocalInput } from '../../lib/format'
import Chip from '../../components/ui/Chip'

function validate(f) {
  const errors = {}
  if (!f.route_id) errors.route_id = 'Choose a route.'
  if (!f.bus_id) errors.bus_id = 'Choose a bus.'
  if (!f.conductor_id) errors.conductor_id = 'Choose a conductor.'
  if (!f.departure_at) errors.departure_at = 'Choose a departure date and time.'
  else if (new Date(fromLocalInput(f.departure_at)) <= new Date())
    errors.departure_at = 'Departure must be in the future.'
  return errors
}

export default function Trips() {
  const [scope, setScope] = useState('upcoming')
  const [options, setOptions] = useState({ routes: [], buses: [], conductors: [] })

  useEffect(() => {
    api.get('/admin/trip-options').then((r) => setOptions(r.data))
  }, [])

  const scheduled = (t) => t.status === 'scheduled' && new Date(t.departure_at) > new Date()

  return (
    <ResourcePage
      key={scope}
      title="Trips"
      subtitle="Trip schedules. Cancel a trip from its bookings list."
      endpoint="/admin/trips"
      listParams={{ scope }}
      noun="Trip"
      icon={CalendarIcon}
      describe={(t) => `${t.origin} → ${t.destination}, ${dateTime(t.departure_at)}`}
      emptyForm={() => ({ route_id: '', bus_id: '', conductor_id: '', departure_at: '' })}
      toForm={(t) => ({
        route_id: String(t.route_id),
        bus_id: String(t.bus_id),
        conductor_id: String(t.conductor_id),
        departure_at: toLocalInput(t.departure_at),
      })}
      toPayload={(f) => ({ ...f, departure_at: fromLocalInput(f.departure_at) })}
      validate={validate}
      canEdit={scheduled}
      canDelete={(t) => scheduled(t) && t.bookings === 0}
      toolbar={
        <div className="mb-4 flex gap-2" role="tablist">
          {[
            ['upcoming', 'Upcoming'],
            ['past', 'Past'],
          ].map(([id, label]) => (
            <Chip key={id} role="tab" aria-selected={scope === id} active={scope === id} onClick={() => setScope(id)}>
              {label}
            </Chip>
          ))}
        </div>
      }
      rowActions={(t) => (
        <Link
          to={`/admin/bookings?tripId=${t.id}`}
          className="grid size-9 place-items-center rounded-full text-brand-700 hover:bg-brand-50"
          aria-label="View bookings for this trip"
          title="Bookings"
        >
          <ClipboardListIcon size={18} />
        </Link>
      )}
      columns={[
        { label: 'Departure', render: (t) => <span className="font-bold">{dateTime(t.departure_at)}</span> },
        { label: 'Route', render: (t) => `${t.origin} → ${t.destination}` },
        { label: 'Bus', render: (t) => `${t.plate_no} · ${t.bus_type}` },
        { label: 'Conductor', render: (t) => t.conductor_name },
        { label: 'Sold', render: (t) => `${t.seats_sold}/${t.seats}` },
        { label: 'Status', render: (t) => <StatusBadge status={t.status} /> },
      ]}
      renderForm={({ form, errors, update }) => (
        <>
          <SelectField label="Route" value={form.route_id} onChange={update('route_id')} error={errors.route_id}>
            <option value="">Choose a route</option>
            {options.routes.map((r) => (
              <option key={r.id} value={r.id}>
                {r.origin} → {r.destination}
              </option>
            ))}
          </SelectField>
          <SelectField label="Bus" value={form.bus_id} onChange={update('bus_id')} error={errors.bus_id}>
            <option value="">Choose a bus</option>
            {options.buses.map((b) => (
              <option key={b.id} value={b.id}>
                {b.plate_no} · {b.type} · {b.seats} seats
              </option>
            ))}
          </SelectField>
          <SelectField
            label="Conductor"
            value={form.conductor_id}
            onChange={update('conductor_id')}
            error={errors.conductor_id}
          >
            <option value="">Choose a conductor</option>
            {options.conductors.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </SelectField>
          <TextField
            label="Departure (Philippine time)"
            type="datetime-local"
            value={form.departure_at}
            onChange={update('departure_at')}
            error={errors.departure_at}
          />
        </>
      )}
    />
  )
}
