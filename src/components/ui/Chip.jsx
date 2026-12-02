// Pill button used for tabs and filters. `active` gives the filled blue look.
// shape="card" is the taller two-line version (conductor trip picker).
export default function Chip({ active = false, shape = 'pill', className = '', children, ...props }) {
  const base =
    shape === 'card'
      ? 'rounded-2xl px-4 py-2.5 text-left'
      : 'flex min-h-11 items-center gap-1.5 rounded-full px-4 font-semibold md:min-h-9'
  const look = active
    ? 'bg-brand-600 text-white shadow-[0_6px_14px_-6px_rgb(15_98_234/0.6)]'
    : 'bg-white text-ink/75 shadow-[0_1px_3px_rgb(14_23_38/0.07)] hover:text-ink'
  return (
    <button type="button" className={`press shrink-0 text-sm ${base} ${look} ${className}`} {...props}>
      {children}
    </button>
  )
}
