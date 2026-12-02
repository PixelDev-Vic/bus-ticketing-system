// Southline Express Transit logo: the mark and wordmark cut from the brand sheet (public/brand).
import { Link } from 'react-router-dom'

// compact: show only the mark until the screen is wide enough for the wordmark.
export default function Logo({ light = false, to = '/', compact = false }) {
  const suffix = light ? '-white' : ''
  return (
    <Link to={to} className="flex items-center gap-2.5" aria-label="Southline Express Transit home">
      <img src={`/brand/southline-mark${suffix}.png`} alt="" className="h-9 w-auto" />
      <img
        src={`/brand/southline-wordmark${suffix}.png`}
        alt="Southline"
        className={`h-5 w-auto ${compact ? 'hidden lg:block' : ''}`}
      />
    </Link>
  )
}
