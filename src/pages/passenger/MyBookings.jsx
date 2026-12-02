// Figure A step 7 and Figure C3: My Bookings, cancel with confirmation, refund rule.
import { useCallback, useEffect, useMemo, useState } from 'react'
import api, { readError } from '../../lib/api'
import PageHeader from '../../components/layout/PageHeader'
import BookingCard, { canCancel } from '../../components/BookingCard'
import Button from '../../components/ui/Button'
import { ConfirmModal } from '../../components/ui/Modal'
import { EmptyState, Loading, Notice } from '../../components/ui/Feedback'
import { TicketIcon } from '../../components/icons'
import { peso } from '../../lib/format'
import { refundFor } from '../../../shared/fares'
import Chip from '../../components/ui/Chip'

const TABS = [
  { id: 'upcoming', label: 'Upcoming', match: (b) => ['pending', 'reserved', 'paid'].includes(b.status) },
  { id: 'past', label: 'Completed', match: (b) => b.status === 'completed' },
  { id: 'cancelled', label: 'Cancelled', match: (b) => b.status === 'cancelled' },
]

const refundPreview = (b) => (b.status === 'paid' ? refundFor(b.amount_paid, b.departure_at) : 0)

export default function MyBookings() {
  const [bookings, setBookings] = useState(null)
  const [tab, setTab] = useState('upcoming')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [target, setTarget] = useState(null)
  const [busy, setBusy] = useState(false)

  const load = useCallback(() => {
    api
      .get('/bookings/mine')
      .then((r) => setBookings(r.data))
      .catch((err) => setError(readError(err).message))
  }, [])

  useEffect(() => {
    load()
  }, [load])

  const list = useMemo(() => {
    const match = TABS.find((t) => t.id === tab).match
    const rows = (bookings || []).filter(match)
    return tab === 'upcoming' ? rows.sort((a, b) => new Date(a.departure_at) - new Date(b.departure_at)) : rows
  }, [bookings, tab])

  const confirmCancel = async () => {
    setBusy(true)
    setError('')
    try {
      const { data } = await api.post(`/bookings/${target.id}/cancel`)
      setNotice(
        data.refund_amount > 0
          ? `Booking ${data.ref_no} cancelled. Your refund of ${peso(data.refund_amount)} is waiting for the terminal office to release it.`
          : `Booking ${data.ref_no} cancelled. The seats are available again. No refund applies.`,
      )
      load()
    } catch (err) {
      setError(readError(err).message)
    } finally {
      setBusy(false)
      setTarget(null)
    }
  }

  // C3: trip not yet departed and not used? No → "Cannot be cancelled". Yes → confirm cancel.
  const tryCancel = (b) => {
    setNotice('')
    if (!canCancel(b)) {
      setError(`Booking ${b.ref_no} cannot be cancelled. The trip has left or the ticket was used.`)
      return
    }
    setError('')
    setTarget(b)
  }

  const refund = target ? refundPreview(target) : 0

  return (
    <div className="page max-w-4xl!">
      <PageHeader title="My Bookings" subtitle="Your e-tickets, reservations and refunds." back="/dashboard" />

      <div className="chip-row mb-2" role="tablist">
        {TABS.map((t) => {
          const count = (bookings || []).filter(t.match).length
          return (
            <Chip key={t.id} role="tab" aria-selected={tab === t.id} active={tab === t.id} onClick={() => setTab(t.id)}>
              {t.label} <span className="opacity-70">{count}</span>
            </Chip>
          )
        })}
      </div>

      <Notice tone="success" className="mb-4">
        {notice}
      </Notice>
      <Notice tone="error" className="mb-4">
        {error}
      </Notice>

      {!bookings && !error && <Loading />}
      {bookings && list.length === 0 && (
        <div className="card">
          <EmptyState icon={TicketIcon} title="Nothing here yet" action={<Button to="/">Search trips</Button>}>
            {tab === 'upcoming' ? 'Book a trip and your e-ticket will show up here.' : 'No bookings in this list.'}
          </EmptyState>
        </div>
      )}
      <div className="stagger grid grid-cols-1 gap-4 md:grid-cols-2">
        {list.map((b) => (
          <BookingCard key={b.id} booking={b} onCancel={tryCancel} />
        ))}
      </div>

      <ConfirmModal
        open={Boolean(target)}
        title={`Cancel booking ${target?.ref_no || ''}?`}
        tone="danger"
        confirmLabel="Cancel booking"
        cancelLabel="Keep booking"
        loading={busy}
        onConfirm={confirmCancel}
        onClose={() => setTarget(null)}
      >
        {target?.status === 'paid'
          ? refund > 0
            ? `You cancel 24 hours or more before departure, so you get 80% back: ${peso(refund)} of ${peso(target.amount_paid)}.`
            : 'The trip leaves in less than 24 hours, so this cancellation has no refund.'
          : 'This booking is not paid yet, so there is nothing to refund.'}{' '}
        The seats go back on sale.
      </ConfirmModal>
    </div>
  )
}
