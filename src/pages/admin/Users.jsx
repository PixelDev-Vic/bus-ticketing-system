// Figure D1 Users module: add conductors, deactivate accounts.
import { useCallback, useEffect, useState } from 'react'
import api, { readError } from '../../lib/api'
import { useAuthStore } from '../../store/authStore'
import PageHeader from '../../components/layout/PageHeader'
import Button from '../../components/ui/Button'
import Modal, { ConfirmModal } from '../../components/ui/Modal'
import { TextField } from '../../components/ui/Field'
import { Loading, Notice } from '../../components/ui/Feedback'
import { AddCircleIcon } from '../../components/icons'
import { validateAccountForm } from '../../lib/validation'
import Chip from '../../components/ui/Chip'

const ROLES = [
  ['', 'Everyone'],
  ['passenger', 'Passengers'],
  ['conductor', 'Conductors'],
  ['admin', 'Admins'],
]
const emptyForm = { name: '', email: '', mobile: '', password: '' }

export default function Users() {
  const me = useAuthStore((s) => s.user)
  const [role, setRole] = useState('')
  const [users, setUsers] = useState(null)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [adding, setAdding] = useState(false)
  const [form, setForm] = useState(emptyForm)
  const [errors, setErrors] = useState({})
  const [formMessage, setFormMessage] = useState('')
  const [toggling, setToggling] = useState(null)
  const [busy, setBusy] = useState(false)

  const load = useCallback(() => {
    api
      .get('/admin/users', { params: role ? { role } : {} })
      .then((r) => setUsers(r.data))
      .catch((err) => setError(readError(err).message))
  }, [role])

  useEffect(() => {
    load()
  }, [load])

  const update = (key) => (e) => {
    setForm((f) => ({ ...f, [key]: e.target.value }))
    setErrors((er) => ({ ...er, [key]: undefined }))
  }

  const addConductor = async (e) => {
    e.preventDefault()
    const problems = validateAccountForm(form)
    if (Object.keys(problems).length) {
      setErrors(problems)
      return
    }
    setBusy(true)
    setFormMessage('')
    try {
      const { data } = await api.post('/admin/users', form)
      setNotice(`Conductor ${data.name} added. They can log in with ${data.email}.`)
      setAdding(false)
      setForm(emptyForm)
      load()
    } catch (err) {
      const { message, fields } = readError(err)
      setErrors(fields)
      setFormMessage(message)
    } finally {
      setBusy(false)
    }
  }

  const toggleActive = async () => {
    setBusy(true)
    setError('')
    try {
      const { data } = await api.patch(`/admin/users/${toggling.id}`, { active: !toggling.active })
      setNotice(`${data.name} is now ${data.active ? 'active' : 'deactivated'}.`)
      load()
    } catch (err) {
      setError(readError(err).message)
    } finally {
      setBusy(false)
      setToggling(null)
    }
  }

  const addButton = (
    <Button onClick={() => setAdding(true)}>
      <AddCircleIcon size={18} /> Add conductor
    </Button>
  )

  return (
    <div>
      <PageHeader title="Users" subtitle="Passenger, conductor and admin accounts." actions={{ desktop: addButton }} />
      <div className="mb-4 md:hidden">{addButton}</div>

      <div className="chip-row mb-1" role="tablist">
        {ROLES.map(([id, label]) => (
          <Chip key={id} role="tab" aria-selected={role === id} active={role === id} onClick={() => setRole(id)}>
            {label}
          </Chip>
        ))}
      </div>

      <Notice tone="success" className="mb-4">
        {notice}
      </Notice>
      <Notice tone="error" className="mb-4">
        {error}
      </Notice>
      {!users && !error && <Loading />}

      {users && (
        <div className="card divide-y divide-line">
          {users.map((u) => (
            <div key={u.id} className="flex flex-wrap items-center gap-3 p-4">
              <span
                className={`grid size-11 place-items-center rounded-full font-bold text-white ${u.active ? 'bg-ink' : 'bg-slate-300'}`}
              >
                {u.name.charAt(0)}
              </span>
              <div className="min-w-0 flex-1">
                <p className="font-semibold">
                  {u.name} {!u.active && <span className="text-xs font-medium text-red-600">· deactivated</span>}
                </p>
                <p className="truncate text-sm text-muted">
                  {u.email} · {u.mobile}
                </p>
              </div>
              <span className="tag capitalize">{u.role}</span>
              {u.id !== me.id && (
                <Button size="sm" variant={u.active ? 'danger' : 'secondary'} onClick={() => setToggling(u)}>
                  {u.active ? 'Deactivate' : 'Reactivate'}
                </Button>
              )}
            </div>
          ))}
        </div>
      )}

      <Modal
        open={adding}
        title="Add conductor"
        onClose={() => setAdding(false)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setAdding(false)}>
              Cancel
            </Button>
            <Button type="submit" form="conductor-form" loading={busy}>
              Add conductor
            </Button>
          </>
        }
      >
        <form id="conductor-form" onSubmit={addConductor} noValidate className="grid gap-4">
          <Notice tone="error">{formMessage}</Notice>
          <TextField label="Full name" value={form.name} onChange={update('name')} error={errors.name} />
          <TextField label="Email" type="email" value={form.email} onChange={update('email')} error={errors.email} />
          <TextField
            label="Mobile no."
            type="tel"
            placeholder="09XXXXXXXXX"
            value={form.mobile}
            onChange={update('mobile')}
            error={errors.mobile}
          />
          <TextField
            label="Temporary password"
            type="password"
            autoComplete="new-password"
            hint="At least 8 characters. The conductor can change it in Profile."
            value={form.password}
            onChange={update('password')}
            error={errors.password}
          />
        </form>
      </Modal>

      <ConfirmModal
        open={Boolean(toggling)}
        title={toggling?.active ? `Deactivate ${toggling?.name}?` : `Reactivate ${toggling?.name}?`}
        tone={toggling?.active ? 'danger' : 'primary'}
        confirmLabel={toggling?.active ? 'Deactivate' : 'Reactivate'}
        loading={busy}
        onConfirm={toggleActive}
        onClose={() => setToggling(null)}
      >
        {toggling?.active
          ? 'They will not be able to log in. A conductor with upcoming trips must be replaced on those trips first.'
          : 'They will be able to log in again.'}
      </ConfirmModal>
    </div>
  )
}
