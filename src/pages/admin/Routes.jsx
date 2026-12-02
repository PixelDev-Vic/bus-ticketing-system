// D1-a: manage routes and fares (origin, destination, fare).
import ResourcePage from '../../components/ResourcePage'
import { TextField } from '../../components/ui/Field'
import { RouteIcon } from '../../components/icons'
import { peso } from '../../lib/format'
import { fareFor } from '../../../shared/fares'

function validate(f) {
  const errors = {}
  if (!f.origin.trim()) errors.origin = 'Origin is required.'
  if (!f.destination.trim()) errors.destination = 'Destination is required.'
  if (f.origin.trim() && f.origin.trim().toLowerCase() === f.destination.trim().toLowerCase()) {
    errors.destination = 'Destination must be different from origin.'
  }
  const fare = Number(f.fare)
  if (!(fare > 0) || fare > 5000) errors.fare = 'Fare must be between ₱1 and ₱5,000.'
  return errors
}

export default function RoutesPage() {
  return (
    <ResourcePage
      title="Routes & fares"
      subtitle="Where buses go and the regular fare per seat. Discounted fares are 20% off."
      endpoint="/admin/routes"
      noun="Route"
      icon={RouteIcon}
      describe={(r) => `${r.origin} → ${r.destination}`}
      emptyForm={() => ({ origin: 'Tanza', destination: '', fare: '' })}
      toForm={(r) => ({ origin: r.origin, destination: r.destination, fare: r.fare })}
      toPayload={(f) => ({ ...f, fare: Number(f.fare) })}
      validate={validate}
      columns={[
        {
          label: 'Route',
          render: (r) => (
            <span className="font-bold">
              {r.origin} → {r.destination}
            </span>
          ),
        },
        { label: 'Fare', render: (r) => peso(r.fare) },
        { label: 'Discounted', render: (r) => peso(fareFor(r.fare, 'student')) },
        { label: 'Upcoming trips', render: (r) => r.upcoming_trips },
      ]}
      renderForm={({ form, errors, update }) => (
        <>
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField label="Origin" value={form.origin} onChange={update('origin')} error={errors.origin} />
            <TextField
              label="Destination"
              value={form.destination}
              onChange={update('destination')}
              error={errors.destination}
            />
          </div>
          <TextField
            label="Regular fare (₱)"
            type="number"
            min={1}
            step="0.01"
            value={form.fare}
            onChange={update('fare')}
            error={errors.fare}
          />
        </>
      )}
    />
  )
}
