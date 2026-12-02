import { useNavigate } from 'react-router-dom'
import { AltArrowLeftIcon } from '../icons'

// Mobile: round back button + centred title (like the "Job Details" reference screen).
// Desktop: large left-aligned title with an optional subtitle and actions.
export default function PageHeader({ title, subtitle, back, actions }) {
  const navigate = useNavigate()
  const goBack = () => (typeof back === 'string' ? navigate(back) : navigate(-1))
  return (
    <header className="mb-6">
      <div className="flex items-center justify-between md:hidden">
        {back ? (
          <button
            onClick={goBack}
            aria-label="Go back"
            className="grid size-11 place-items-center rounded-full bg-white shadow-(--shadow-card)"
          >
            <AltArrowLeftIcon size={22} />
          </button>
        ) : (
          <span className="size-11" />
        )}
        <h1 className="text-base font-bold">{title}</h1>
        <span className="flex min-w-11 justify-end">{actions?.mobile}</span>
      </div>

      <div className="hidden items-end justify-between gap-6 md:flex">
        <div>
          {back && (
            <button
              onClick={goBack}
              className="mb-1.5 -ml-2 inline-flex min-h-8 items-center gap-1 rounded-full px-2 text-sm font-semibold text-brand-700 hover:bg-brand-50"
            >
              <AltArrowLeftIcon size={18} /> Back
            </button>
          )}
          <h1 className="text-3xl font-extrabold tracking-tight">{title}</h1>
          {subtitle && <p className="mt-1.5 text-base text-muted">{subtitle}</p>}
        </div>
        {actions?.desktop}
      </div>
      {subtitle && <p className="mt-3 text-center text-sm text-muted md:hidden">{subtitle}</p>}
    </header>
  )
}
