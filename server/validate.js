// Shared form validation. Returns { data } or { fields } with a message per bad field.

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const MOBILE = /^09\d{9}$/ // PH mobile: 09XXXXXXXXX

export function validateAccount(body = {}) {
  const data = {
    name: String(body.name || '').trim(),
    email: String(body.email || '')
      .trim()
      .toLowerCase(),
    mobile: String(body.mobile || '').replace(/[\s-]/g, ''),
    password: String(body.password || ''),
  }
  const fields = {}
  if (data.name.length < 2) fields.name = 'Enter the full name.'
  if (!EMAIL.test(data.email)) fields.email = 'Enter a valid email address.'
  if (!MOBILE.test(data.mobile)) fields.mobile = 'Use the format 09XXXXXXXXX.'
  if (data.password.length < 8) fields.password = 'Use at least 8 characters.'
  return Object.keys(fields).length ? { fields } : { data }
}

const PLATE = /^[A-Z]{3}\s?\d{3,4}$/

export function validateBus(body = {}) {
  const data = {
    plate_no: String(body.plate_no || '')
      .trim()
      .toUpperCase()
      .replace(/\s+/g, ' '),
    type: body.type,
    seats: Number(body.seats),
  }
  const fields = {}
  if (!PLATE.test(data.plate_no)) fields.plate_no = 'Use a plate like ABC 1234.'
  if (!['Regular', 'Aircon', 'Deluxe'].includes(data.type)) fields.type = 'Choose a bus type.'
  if (!Number.isInteger(data.seats) || data.seats < 10 || data.seats > 60) fields.seats = 'Seats must be 10 to 60.'
  return Object.keys(fields).length ? { fields } : { data }
}

export function validateRoute(body = {}) {
  const data = {
    origin: String(body.origin || '').trim(),
    destination: String(body.destination || '').trim(),
    fare: Number(body.fare),
  }
  const fields = {}
  if (!data.origin) fields.origin = 'Origin is required.'
  if (!data.destination) fields.destination = 'Destination is required.'
  if (data.origin && data.origin.toLowerCase() === data.destination.toLowerCase()) {
    fields.destination = 'Destination must be different from origin.'
  }
  if (!(data.fare > 0) || data.fare > 5000) fields.fare = 'Fare must be between ₱1 and ₱5,000.'
  return Object.keys(fields).length ? { fields } : { data }
}

export function validateTrip(body = {}) {
  const data = {
    route_id: Number(body.route_id),
    bus_id: Number(body.bus_id),
    conductor_id: Number(body.conductor_id),
    departure_at: body.departure_at ? new Date(body.departure_at) : null,
  }
  const fields = {}
  if (!data.route_id) fields.route_id = 'Choose a route.'
  if (!data.bus_id) fields.bus_id = 'Choose a bus.'
  if (!data.conductor_id) fields.conductor_id = 'Choose a conductor.'
  if (!data.departure_at || Number.isNaN(data.departure_at.getTime())) {
    fields.departure_at = 'Choose a departure date and time.'
  } else if (data.departure_at <= new Date()) {
    fields.departure_at = 'Departure must be in the future.'
  }
  return Object.keys(fields).length ? { fields } : { data }
}
