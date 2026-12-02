export default function StatCard({ icon: Icon, label, value, note, highlight = false }) {
  if (highlight) {
    return (
      <div className="hero-gradient relative overflow-hidden rounded-(--radius-card) p-5 text-white shadow-(--shadow-float)">
        <div className="flex items-center justify-between">
          <p className="text-sm font-medium text-white/90">{label}</p>
          {Icon && (
            <span className="grid size-10 place-items-center rounded-xl bg-white/20">
              <Icon size={22} />
            </span>
          )}
        </div>
        <p className="mt-3 text-3xl font-extrabold tracking-tight">{value}</p>
        {note && <p className="mt-1 text-xs text-white/90">{note}</p>}
      </div>
    )
  }
  return (
    <div className="card p-5">
      <div className="flex items-center justify-between">
        <p className="text-sm font-medium text-muted">{label}</p>
        {Icon && (
          <span className="grid size-10 place-items-center rounded-xl bg-brand-50 text-brand-600">
            <Icon size={22} />
          </span>
        )}
      </div>
      <p className="mt-3 text-3xl font-extrabold tracking-tight">{value}</p>
      {note && <p className="mt-1 text-xs text-muted">{note}</p>}
    </div>
  )
}
