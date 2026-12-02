// Bus seat map (Figure C2 step 2). Deluxe buses use a 2–1 layout, others 2–2.
import { useMemo } from 'react'

const SEAT_STYLE = {
  available: 'bg-white border-line text-ink hover:border-brand-400 hover:bg-brand-50',
  selected: 'bg-gradient-to-b from-brand-500 to-brand-700 border-brand-600 text-white shadow-(--shadow-button)',
  taken: 'bg-slate-100 border-slate-100 text-slate-300 cursor-not-allowed',
}

function buildRows(seats, busType) {
  const left = 2
  const right = busType === 'Deluxe' ? 1 : 2
  const perRow = left + right
  const rows = []
  for (let i = 0; i < seats.length; i += perRow) {
    // The back row fills the aisle when exactly one seat would be left over (e.g. 45 = 11 × 4 + 5).
    if (seats.length - (i + perRow) === 1) {
      rows.push({ back: seats.slice(i) })
      break
    }
    const row = seats.slice(i, i + perRow)
    rows.push({ left: row.slice(0, left), right: row.slice(left) })
  }
  return rows
}

function Seat({ seat, selected, onToggle }) {
  const taken = seat.status === 'booked' || seat.status === 'held'
  const style = selected ? SEAT_STYLE.selected : taken ? SEAT_STYLE.taken : SEAT_STYLE.available
  return (
    <button
      type="button"
      disabled={taken}
      onClick={() => onToggle(seat.seat_no)}
      aria-pressed={selected}
      aria-label={`Seat ${seat.seat_no}${taken ? ', taken' : selected ? ', selected' : ', available'}`}
      className={`press relative grid size-11 place-items-center rounded-t-xl rounded-b-md border-2 text-sm font-bold sm:size-12 ${selected ? 'seat-pop' : ''} ${style}`}
    >
      {seat.seat_no}
      <span className="absolute inset-x-1.5 -bottom-1 h-1 rounded-full bg-current opacity-20" />
    </button>
  )
}

export default function SeatMap({ seats, busType, selected, onToggle }) {
  const rows = useMemo(() => buildRows(seats, busType), [seats, busType])
  const isSel = (n) => selected.includes(n)

  return (
    <div className="mx-auto w-fit rounded-[36px] border-2 border-brand-100 bg-gradient-to-b from-white to-brand-50/60 p-4 sm:p-6">
      <div className="mb-5 flex items-center justify-between border-b-2 border-dashed border-brand-100 pb-4">
        <span className="rounded-lg bg-brand-50 px-2.5 py-1 text-[11px] font-semibold text-brand-700">Door</span>
        <span className="flex items-center gap-2 text-[11px] font-semibold text-muted">
          Driver
          <svg width="26" height="26" viewBox="0 0 24 24" fill="none" aria-hidden="true" className="text-ink/60">
            <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="1.6" />
            <circle cx="12" cy="12" r="2.2" stroke="currentColor" strokeWidth="1.6" />
            <path d="M3.5 10.5h6.3M14.2 10.5h6.3M12 14.2V21" stroke="currentColor" strokeWidth="1.6" />
          </svg>
        </span>
      </div>
      <div className="flex flex-col gap-2.5">
        {rows.map((row, i) =>
          row.back ? (
            <div key={i} className="flex justify-center gap-2 border-t-2 border-dashed border-brand-100 pt-2.5">
              {row.back.map((s) => (
                <Seat key={s.seat_no} seat={s} selected={isSel(s.seat_no)} onToggle={onToggle} />
              ))}
            </div>
          ) : (
            <div key={i} className="flex items-center gap-2">
              <div className="flex gap-2">
                {row.left.map((s) => (
                  <Seat key={s.seat_no} seat={s} selected={isSel(s.seat_no)} onToggle={onToggle} />
                ))}
              </div>
              <div className="w-6 text-center text-[11px] font-semibold text-muted/60 sm:w-8">{i + 1}</div>
              <div className="flex gap-2">
                {row.right.map((s) => (
                  <Seat key={s.seat_no} seat={s} selected={isSel(s.seat_no)} onToggle={onToggle} />
                ))}
              </div>
            </div>
          ),
        )}
      </div>
    </div>
  )
}

export function SeatLegend() {
  const item = (cls, label) => (
    <span className="flex items-center gap-2">
      <span className={`size-4 rounded-md border-2 ${cls}`} />
      {label}
    </span>
  )
  return (
    <div className="flex flex-wrap gap-x-5 gap-y-2 text-sm font-medium text-muted">
      {item('bg-white border-line', 'Available')}
      {item('bg-brand-500 border-brand-600', 'Your pick')}
      {item('bg-slate-100 border-slate-100', 'Taken')}
    </div>
  )
}
