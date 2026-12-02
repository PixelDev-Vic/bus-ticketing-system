// D1-a: manage buses (plate no., type, seats).
import ResourcePage from '../../components/ResourcePage'
import { SelectField, TextField } from '../../components/ui/Field'
import { BusIcon } from '../../components/icons'

const TYPES = ['Regular', 'Aircon', 'Deluxe']

function validate(f) {
  const errors = {}
  if (!/^[A-Z]{3}\s?\d{3,4}$/i.test(f.plate_no.trim())) errors.plate_no = 'Use a plate like ABC 1234.'
  if (!TYPES.includes(f.type)) errors.type = 'Choose a bus type.'
  const seats = Number(f.seats)
  if (!Number.isInteger(seats) || seats < 10 || seats > 60) errors.seats = 'Seats must be 10 to 60.'
  return errors
}

export default function Buses() {
  return (
    <ResourcePage
      title="Buses"
      subtitle="The fleet used for trips. Seat count sets the seat map of new trips."
      endpoint="/admin/buses"
      noun="Bus"
      icon={BusIcon}
      describe={(b) => b.plate_no}
      emptyForm={() => ({ plate_no: '', type: 'Aircon', seats: 45 })}
      toForm={(b) => ({ plate_no: b.plate_no, type: b.type, seats: b.seats })}
      toPayload={(f) => ({ ...f, seats: Number(f.seats) })}
      validate={validate}
      columns={[
        { label: 'Plate no.', render: (b) => <span className="font-bold">{b.plate_no}</span> },
        { label: 'Type', render: (b) => <span className="tag">{b.type}</span> },
        { label: 'Seats', render: (b) => b.seats },
        { label: 'Upcoming trips', render: (b) => b.upcoming_trips },
      ]}
      renderForm={({ form, errors, update }) => (
        <>
          <TextField
            label="Plate no."
            placeholder="ABC 1234"
            value={form.plate_no}
            onChange={update('plate_no')}
            error={errors.plate_no}
          />
          <SelectField label="Bus type" value={form.type} onChange={update('type')} error={errors.type}>
            {TYPES.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </SelectField>
          <TextField
            label="Seats"
            type="number"
            min={10}
            max={60}
            value={form.seats}
            onChange={update('seats')}
            error={errors.seats}
            hint="Deluxe buses use a 2–1 seat layout, others 2–2."
          />
        </>
      )}
    />
  )
}
