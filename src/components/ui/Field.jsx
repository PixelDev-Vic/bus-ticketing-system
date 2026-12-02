import { useId } from 'react'

const control = (error) =>
  `w-full h-12 rounded-2xl border bg-white px-4 text-base text-ink placeholder:text-muted/70 outline-none transition
   focus:border-brand-400 focus:ring-4 focus:ring-brand-100 ${error ? 'border-red-400 bg-red-50/40' : 'border-line'}`

function Wrapper({ id, label, error, hint, icon, children, className = '' }) {
  return (
    <div className={className}>
      {label && (
        <label htmlFor={id} className="mb-1.5 block text-sm font-semibold text-ink/80">
          {label}
        </label>
      )}
      <div className="relative">
        {icon && (
          <span className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-muted">{icon}</span>
        )}
        {children}
      </div>
      {error ? (
        <p id={`${id}-error`} className="mt-1.5 text-sm font-medium text-red-600">
          {error}
        </p>
      ) : (
        hint && <p className="mt-1.5 text-sm text-muted">{hint}</p>
      )}
    </div>
  )
}

export function TextField({ label, error, hint, icon, className, inputClassName = '', ...props }) {
  const id = useId()
  return (
    <Wrapper id={id} label={label} error={error} hint={hint} icon={icon} className={className}>
      <input
        id={id}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? `${id}-error` : undefined}
        className={`${control(error)} ${icon ? 'pl-11' : ''} ${inputClassName}`}
        {...props}
      />
    </Wrapper>
  )
}

export function SelectField({ label, error, hint, icon, className, children, ...props }) {
  const id = useId()
  return (
    <Wrapper id={id} label={label} error={error} hint={hint} icon={icon} className={className}>
      <select
        id={id}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? `${id}-error` : undefined}
        className={`${control(error)} appearance-none pr-10 ${icon ? 'pl-11' : ''}`}
        {...props}
      >
        {children}
      </select>
      <span className="pointer-events-none absolute top-1/2 right-4 -translate-y-1/2 text-muted">
        <svg width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden="true">
          <path
            d="M3 4.5 6 7.5 9 4.5"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </span>
    </Wrapper>
  )
}
