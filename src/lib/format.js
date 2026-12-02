// Display helpers. All times are shown in Philippine time.
const TZ = 'Asia/Manila'

export const peso = (n) =>
  `₱${Number(n || 0).toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`

export const time = (d) => new Date(d).toLocaleTimeString('en-PH', { timeZone: TZ, hour: 'numeric', minute: '2-digit' })

export const date = (d) =>
  new Date(d).toLocaleDateString('en-PH', { timeZone: TZ, weekday: 'short', month: 'short', day: 'numeric' })

export const dateLong = (d) =>
  new Date(d).toLocaleDateString('en-PH', {
    timeZone: TZ,
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  })

export const dateTime = (d) => `${date(d)}, ${time(d)}`

// "YYYY-MM-DD" for a date string → readable label, without timezone shifts.
export const dayLabel = (ymd) => date(`${ymd}T12:00:00+08:00`)

export function todayManila() {
  return new Date(Date.now() + 8 * 36e5).toISOString().slice(0, 10)
}

export function addDays(ymd, days) {
  const d = new Date(`${ymd}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + days)
  return d.toISOString().slice(0, 10)
}

// Value for <input type="datetime-local"> in Manila time
export function toLocalInput(d) {
  return new Date(new Date(d).getTime() + 8 * 36e5).toISOString().slice(0, 16)
}
export function fromLocalInput(v) {
  return v ? new Date(`${v}:00+08:00`).toISOString() : ''
}

export const DISCOUNTS = {
  none: 'Regular',
  student: 'Student',
  senior: 'Senior citizen',
  pwd: 'PWD',
}

export const PAYMENT = { gcash: 'GCash', card: 'Card', counter: 'Pay at terminal' }
