import { Link } from 'react-router-dom'

const VARIANTS = {
  primary:
    'text-white bg-gradient-to-b from-brand-500 to-brand-700 shadow-(--shadow-button) hover:from-brand-600 hover:to-brand-800',
  secondary:
    'bg-white text-ink border border-line shadow-[0_1px_3px_rgb(14_23_38/0.07)] hover:border-brand-200 hover:text-brand-700',
  dark: 'bg-ink text-white hover:bg-ink/85',
  ghost: 'text-brand-700 hover:bg-brand-50',
  danger: 'bg-white text-red-600 border border-red-200 hover:bg-red-50',
  'danger-solid': 'text-white bg-red-600 hover:bg-red-700',
}

const SIZES = {
  sm: 'h-11 px-4 text-sm gap-1.5 md:h-9',
  md: 'h-11 px-5 text-sm gap-2',
  lg: 'h-13 px-7 text-base gap-2',
}

export default function Button({
  to,
  variant = 'primary',
  size = 'md',
  className = '',
  loading = false,
  disabled,
  children,
  ...props
}) {
  const classes = `press inline-flex shrink-0 items-center justify-center rounded-full font-semibold
    disabled:cursor-not-allowed disabled:opacity-55 ${VARIANTS[variant]} ${SIZES[size]} ${className}`
  if (to) {
    return (
      <Link to={to} className={classes} {...props}>
        {children}
      </Link>
    )
  }
  return (
    <button className={classes} disabled={disabled || loading} {...props}>
      {loading && <span className="size-4 animate-spin rounded-full border-2 border-current border-r-transparent" />}
      {children}
    </button>
  )
}
