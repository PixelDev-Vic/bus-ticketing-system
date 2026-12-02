import { useEffect, useState } from 'react'
import { ClockCircleIcon } from '../icons'

// Shows the time left on the 10-minute seat hold and calls onExpire when it ends.
export default function Countdown({ until, onExpire, className = '' }) {
  const left = () => Math.max(0, new Date(until).getTime() - Date.now())
  const [ms, setMs] = useState(left)

  useEffect(() => {
    setMs(left())
    const timer = setInterval(() => {
      const next = left()
      setMs(next)
      if (next <= 0) {
        clearInterval(timer)
        onExpire?.()
      }
    }, 1000)
    return () => clearInterval(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [until])

  const mins = Math.floor(ms / 60000)
  const secs = Math.floor((ms % 60000) / 1000)
  const urgent = ms < 120000
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-bold tabular-nums ${
        urgent ? 'urgent-pulse bg-red-100 text-red-700' : 'bg-brand-100 text-brand-800'
      } ${className}`}
    >
      <ClockCircleIcon size={16} />
      {/* Screen readers hear only the moments that matter, not every second. */}
      <span className="sr-only" aria-live="polite">
        {urgent && ms > 0 ? 'Less than 2 minutes left to pay.' : ''}
        {ms === 0 ? 'Time ran out.' : ''}
      </span>
      {String(mins).padStart(2, '0')}:{String(secs).padStart(2, '0')} left
    </span>
  )
}
