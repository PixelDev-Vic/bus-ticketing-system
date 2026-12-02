// Figure D1-b: bookings list (filter by trip, date, status) → counter payment, refund request, cancel a trip.
import { useCallback, useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import api, { readError } from '../../lib/api'
import PageHeader from '../../components/layout/PageHeader'
import Button from '../../components/ui/Button'
import Modal, { ConfirmModal } from '../../components/ui/Modal'
import { SelectField, TextField } from '../../components/ui/Field'
import { EmptyState, Loading, Notice, StatusBadge } from '../../components/ui/Feedback'
import { ClipboardListIcon, MagnifierIcon } from '../../components/icons'
import { PAYMENT, dateTime, peso } from '../../lib/format'

const STATUSES = [
  ['', 'All statuses'],
  ['reserved', 'Reserved (pay at counter)'],
  ['paid', 'Booked (paid)'],
  ['refund', 'Refund requests'],
  ['pending', 'Awaiting online payment'],
  ['completed', 'Completed'],
  ['cancelled', 'Cancelled'],
]

export default function Bookings() {
  const [params, setParams] = useSearchParams()
  const filters = {
    tripId: params.get('tripId') || '',
    date: params.get('date') || '',
    status: params.get('status') || '',
    q: params.get('q') || '',
  }
  const [query, setQuery] = useState(filters.q)
  const [trips, setTrips] = useState([])
  const [rows, setRows] = useState(null)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [paying, setPaying] = useState(null)
  const [amount, setAmount] = useState('')
  const [amountError, setAmountError] = useState('')
  const [refunding, setRefunding] = useState(null)
  const [cancelTrip, setCancelTrip] = useState(false)
  const [busy, setBusy] = useState(false)

  const key = params.toString()
  const load = useCallback(() => {
    setRows(null)
    api
      .get('/admin/bookings', { params: Object.fromEntries(new URLSearchParams(key)) })
      .then((r) => setRows(r.data))
      .catch((err) => setError(readError(err).message))
  }, [key])

  useEffect(() => {
    load()
  }, [load])

  useEffect(() => {
    api.get('/admin/trips').then((r) => setTrips(r.data))
  }, [])

  const setFilter = (name, value) => {
    const next = new URLSearchParams(params)
    if (value) next.set(name, value)
    else next.delete(name)
    setParams(next)
  }

  const selectedTrip = trips.find((t) => String(t.id) === filters.tripId)

  // Counter payment: paid in full? → Mark Paid, else keep Reserved
  const markPaid = async (e) => {
    e.preventDefault()
    if (!(Number(amount) > 0)) {
      setAmountError('Enter the amount received.')
      return
    }
    setBusy(true)
    try {
      const { data } = await api.post(`/admin/bookings/${paying.id}/mark-paid`, { amountReceived: Number(amount) })
      const change = Number(amount) - data.total
      setNotice(`Booking ${data.ref_no} marked Paid.${change > 0 ? ` Give ${peso(change)} change.` : ''}`)
      setPaying(null)
      load()
    } catch (err) {
      setAmountError(readError(err).message)
    } finally {
      setBusy(false)
    }
  }

  const releaseRefund = async () => {
    setBusy(true)
    try {
      const { data } = await api.post(`/admin/bookings/${refunding.id}/release-refund`)
      setNotice(`Refund of ${peso(data.refund_amount)} for ${data.ref_no} released. The passenger was notified.`)
      load()
    } catch (err) {
      setError(readError(err).message)
    } finally {
      setBusy(false)
      setRefunding(null)
    }
  }

  const confirmCancelTrip = async () => {
    setBusy(true)
    try {
      const { data } = await api.post(`/admin/trips/${filters.tripId}/cancel`)
      setNotice(
        `Trip cancelled. ${data.cancelledBookings} booking(s) cancelled with a full refund, and passengers were notified.`,
      )
      setTrips((list) => list.map((t) => (String(t.id) === filters.tripId ? { ...t, status: 'cancelled' } : t)))
      load()
    } catch (err) {
      setError(readError(err).message)
    } finally {
      setBusy(false)
      setCancelTrip(false)
    }
  }

  const actionsFor = (b) => (
    <div className="flex justify-end gap-2">
      {b.status === 'reserved' && (
        <Button
          size="sm"
          onClick={() => {
            setPaying(b)
            setAmount(String(b.total))
            setAmountError('')
          }}
        >
          Mark paid
        </Button>
      )}
      {b.refund_status === 'pending' && (
        <Button size="sm" variant="dark" onClick={() => setRefunding(b)}>
          Release refund
        </Button>
      )}
    </div>
  )

  return (
    <div>
      <PageHeader title="Bookings" subtitle="Counter payments, refund requests and trip cancellations." />

      <div className="card mb-5 grid grid-cols-2 gap-3 p-5 lg:grid-cols-4">
        <SelectField
          className="col-span-2 lg:col-span-1"
          label="Trip"
          value={filters.tripId}
          onChange={(e) => setFilter('tripId', e.target.value)}
        >
          <option value="">All trips</option>
          {filters.tripId && !selectedTrip && <option value={filters.tripId}>Trip #{filters.tripId}</option>}
          {trips.map((t) => (
            <option key={t.id} value={t.id}>
              {dateTime(t.departure_at)} · {t.origin} → {t.destination}
            </option>
          ))}
        </SelectField>
        <TextField
          label="Travel date"
          type="date"
          value={filters.date}
          onChange={(e) => setFilter('date', e.target.value)}
        />
        <SelectField label="Status" value={filters.status} onChange={(e) => setFilter('status', e.target.value)}>
          {STATUSES.map(([v, l]) => (
            <option key={v} value={v}>
              {l}
            </option>
          ))}
        </SelectField>
        <form
          className="col-span-2 lg:col-span-1"
          onSubmit={(e) => {
            e.preventDefault()
            setFilter('q', query.trim())
          }}
        >
          <TextField
            label="Reference no. or name"
            icon={<MagnifierIcon size={18} />}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="BT-… or name"
          />
        </form>
      </div>

      {selectedTrip && (
        <div className="card mb-5 flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-xs text-muted">Selected trip</p>
            <p className="font-bold">
              {selectedTrip.origin} → {selectedTrip.destination} · {dateTime(selectedTrip.departure_at)}
            </p>
            <p className="text-sm text-muted">
              {selectedTrip.plate_no} · {selectedTrip.conductor_name} · {selectedTrip.seats_sold}/{selectedTrip.seats}{' '}
              sold
            </p>
          </div>
          {selectedTrip.status === 'scheduled' ? (
            <Button variant="danger" onClick={() => setCancelTrip(true)}>
              Cancel this trip
            </Button>
          ) : (
            <StatusBadge status={selectedTrip.status} />
          )}
        </div>
      )}

      <Notice tone="success" className="mb-4">
        {notice}
      </Notice>
      <Notice tone="error" className="mb-4">
        {error}
      </Notice>

      {!rows && !error && <Loading />}
      {rows && rows.length === 0 && (
        <div className="card">
          <EmptyState icon={ClipboardListIcon} title="No bookings match these filters" />
        </div>
      )}

      {rows && rows.length > 0 && (
        <>
          <div className="card hidden overflow-x-auto md:block">
            <table className="w-full text-left text-sm whitespace-nowrap">
              <thead className="bg-mist text-xs text-muted">
                <tr>
                  {['Reference', 'Passenger', 'Trip', 'Seats', 'Amount', 'Status', ''].map((h) => (
                    <th key={h} className="px-4 py-3 font-semibold whitespace-nowrap">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {rows.map((b) => (
                  <tr key={b.id} className="hover:bg-brand-50/40">
                    <td className="px-4 py-3 font-bold whitespace-nowrap">{b.ref_no}</td>
                    <td className="px-4 py-3">
                      <p className="font-medium">{b.user_name}</p>
                      <p className="text-xs text-muted">{b.user_mobile}</p>
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-medium whitespace-nowrap">
                        {b.origin} → {b.destination}
                      </p>
                      <p className="text-xs text-muted">{dateTime(b.departure_at)}</p>
                    </td>
                    <td className="px-4 py-3">{b.passengers.map((p) => p.seat_no).join(', ')}</td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <p className="font-semibold">{peso(b.total)}</p>
                      <p className="text-xs text-muted">{PAYMENT[b.payment_method]}</p>
                      {b.refund_amount > 0 && (
                        <p className="text-xs text-brand-700">
                          Refund {peso(b.refund_amount)} · {b.refund_status}
                        </p>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={b.status} />
                    </td>
                    <td className="px-4 py-3">{actionsFor(b)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="stagger grid gap-3 md:hidden">
            {rows.map((b) => (
              <div key={b.id} className="card p-5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-bold">{b.ref_no}</p>
                    <p className="text-sm text-muted">{b.user_name}</p>
                  </div>
                  <StatusBadge status={b.status} />
                </div>
                <p className="mt-3 text-sm font-medium">
                  {b.origin} → {b.destination} · {dateTime(b.departure_at)}
                </p>
                <p className="mt-1 text-sm text-muted">
                  Seats {b.passengers.map((p) => p.seat_no).join(', ')} · {peso(b.total)} · {PAYMENT[b.payment_method]}
                </p>
                {b.refund_amount > 0 && (
                  <p className="mt-1 text-sm text-brand-700">
                    Refund {peso(b.refund_amount)} · {b.refund_status}
                  </p>
                )}
                <div className="mt-3">{actionsFor(b)}</div>
              </div>
            ))}
          </div>
        </>
      )}

      <Modal
        open={Boolean(paying)}
        title={`Counter payment · ${paying?.ref_no || ''}`}
        onClose={() => setPaying(null)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setPaying(null)}>
              Keep reserved
            </Button>
            <Button type="submit" form="pay-form" loading={busy}>
              Mark paid
            </Button>
          </>
        }
      >
        {paying && (
          <form id="pay-form" onSubmit={markPaid} noValidate className="grid gap-4">
            <p className="text-sm text-muted">
              {paying.user_name} · {paying.passengers.length} seat(s). Amount due:{' '}
              <span className="font-bold text-ink">{peso(paying.total)}</span>
            </p>
            <TextField
              label="Amount received (₱)"
              type="number"
              min={0}
              step="0.01"
              value={amount}
              onChange={(e) => {
                setAmount(e.target.value)
                setAmountError('')
              }}
              error={amountError}
            />
          </form>
        )}
      </Modal>

      <ConfirmModal
        open={Boolean(refunding)}
        title="Release this refund?"
        confirmLabel={`Release ${refunding ? peso(refunding.refund_amount) : ''}`}
        loading={busy}
        onConfirm={releaseRefund}
        onClose={() => setRefunding(null)}
      >
        Booking {refunding?.ref_no} for {refunding?.user_name} was cancelled 24 hours or more before departure. The
        passenger gets 80% back.
      </ConfirmModal>

      <ConfirmModal
        open={cancelTrip}
        title="Cancel this whole trip?"
        tone="danger"
        confirmLabel="Cancel trip"
        cancelLabel="Keep trip"
        loading={busy}
        onConfirm={confirmCancelTrip}
        onClose={() => setCancelTrip(false)}
      >
        Every booking on this trip is cancelled with a 100% refund, and each passenger gets a notice on their dashboard.
      </ConfirmModal>
    </div>
  )
}
