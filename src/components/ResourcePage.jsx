// Figure D1-a: the same add / edit / delete steps for buses, routes and trips.
// (1) open list → action? → (2) fill form → valid? → (3) save | confirm delete → used? → block or delete.
import { useCallback, useEffect, useState } from 'react'
import api, { readError } from '../lib/api'
import PageHeader from './layout/PageHeader'
import Button from './ui/Button'
import Modal, { ConfirmModal } from './ui/Modal'
import { EmptyState, Loading, Notice } from './ui/Feedback'
import { AddCircleIcon, PenIcon, TrashBinTrashIcon } from './icons'

export default function ResourcePage({
  title,
  subtitle,
  endpoint,
  listParams,
  noun,
  icon,
  columns,
  emptyForm,
  toForm,
  toPayload = (f) => f,
  renderForm,
  validate,
  rowActions,
  canEdit = () => true,
  canDelete = () => true,
  describe,
  toolbar,
}) {
  const [rows, setRows] = useState(null)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [editing, setEditing] = useState(null) // { id?, form }
  const [errors, setErrors] = useState({})
  const [formMessage, setFormMessage] = useState('')
  const [deleting, setDeleting] = useState(null)
  const [busy, setBusy] = useState(false)

  const paramsKey = JSON.stringify(listParams || {})
  const load = useCallback(() => {
    api
      .get(endpoint, { params: JSON.parse(paramsKey) })
      .then((r) => setRows(r.data))
      .catch((err) => setError(readError(err).message))
  }, [endpoint, paramsKey])

  useEffect(() => {
    load()
  }, [load])

  const openForm = (row) => {
    setErrors({})
    setFormMessage('')
    setEditing(row ? { id: row.id, form: toForm(row) } : { form: emptyForm() })
  }

  const update = (key) => (e) => {
    const value = e.target.value
    setEditing((ed) => ({ ...ed, form: { ...ed.form, [key]: value } }))
    setErrors((er) => ({ ...er, [key]: undefined }))
  }

  const save = async (e) => {
    e.preventDefault()
    const problems = validate?.(editing.form) || {}
    if (Object.keys(problems).length) {
      setErrors(problems)
      return
    }
    setBusy(true)
    setFormMessage('')
    try {
      const payload = toPayload(editing.form)
      if (editing.id) await api.put(`${endpoint}/${editing.id}`, payload)
      else await api.post(endpoint, payload)
      setNotice(`${noun} ${editing.id ? 'updated' : 'added'}.`)
      setEditing(null)
      load()
    } catch (err) {
      const { message, fields } = readError(err)
      setErrors(fields)
      setFormMessage(message)
    } finally {
      setBusy(false)
    }
  }

  const remove = async () => {
    setBusy(true)
    setError('')
    try {
      await api.delete(`${endpoint}/${deleting.id}`)
      setNotice(`${noun} deleted.`)
      load()
    } catch (err) {
      setError(readError(err).message) // Block delete, show reason
    } finally {
      setBusy(false)
      setDeleting(null)
    }
  }

  const actions = (row) => (
    <div className="flex justify-end gap-1">
      {rowActions?.(row, { reload: load, setNotice, setError })}
      {canEdit(row) && (
        <button
          onClick={() => openForm(row)}
          className="grid size-9 place-items-center rounded-full text-brand-700 hover:bg-brand-50"
          aria-label={`Edit ${describe(row)}`}
        >
          <PenIcon size={18} />
        </button>
      )}
      {canDelete(row) && (
        <button
          onClick={() => setDeleting(row)}
          className="grid size-9 place-items-center rounded-full text-red-600 hover:bg-red-50"
          aria-label={`Delete ${describe(row)}`}
        >
          <TrashBinTrashIcon size={18} />
        </button>
      )}
    </div>
  )

  const addButton = (
    <Button onClick={() => openForm(null)}>
      <AddCircleIcon size={18} /> Add {noun.toLowerCase()}
    </Button>
  )

  return (
    <div>
      <PageHeader title={title} subtitle={subtitle} actions={{ desktop: addButton }} />
      <div className="mb-4 md:hidden">{addButton}</div>
      {toolbar}

      <Notice tone="success" className="mb-4">
        {notice}
      </Notice>
      <Notice tone="error" className="mb-4">
        {error}
      </Notice>

      {!rows && !error && <Loading />}
      {rows && rows.length === 0 && (
        <div className="card">
          <EmptyState icon={icon} title={`No ${noun.toLowerCase()}s yet`} action={addButton} />
        </div>
      )}

      {rows && rows.length > 0 && (
        <>
          {/* Desktop table */}
          <div className="card hidden overflow-x-auto md:block">
            <table className="w-full text-left text-sm whitespace-nowrap">
              <thead className="bg-mist text-xs text-muted">
                <tr>
                  {columns.map((c) => (
                    <th key={c.label} className="px-4 py-3 font-semibold">
                      {c.label}
                    </th>
                  ))}
                  <th className="px-5 py-3" />
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {rows.map((row) => (
                  <tr key={row.id} className="hover:bg-brand-50/40">
                    {columns.map((c) => (
                      <td key={c.label} className="px-4 py-3.5 align-middle">
                        {c.render(row)}
                      </td>
                    ))}
                    <td className="px-2 py-2">{actions(row)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Phone cards */}
          <div className="stagger grid gap-3 md:hidden">
            {rows.map((row) => (
              <div key={row.id} className="card p-5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 font-bold">{columns[0].render(row)}</div>
                  {actions(row)}
                </div>
                <dl className="mt-2 grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
                  {columns.slice(1).map((c) => (
                    <div key={c.label}>
                      <dt className="text-xs text-muted">{c.label}</dt>
                      <dd className="font-medium">{c.render(row)}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            ))}
          </div>
        </>
      )}

      <Modal
        open={Boolean(editing)}
        title={editing?.id ? `Edit ${noun.toLowerCase()}` : `Add ${noun.toLowerCase()}`}
        onClose={() => setEditing(null)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setEditing(null)}>
              Cancel
            </Button>
            <Button type="submit" form="resource-form" loading={busy}>
              Save {noun.toLowerCase()}
            </Button>
          </>
        }
      >
        {editing && (
          <form id="resource-form" onSubmit={save} noValidate className="grid gap-4">
            <Notice tone="error">{formMessage}</Notice>
            {renderForm({ form: editing.form, errors, update, isEdit: Boolean(editing.id) })}
          </form>
        )}
      </Modal>

      <ConfirmModal
        open={Boolean(deleting)}
        title={`Delete ${deleting ? describe(deleting) : ''}?`}
        tone="danger"
        confirmLabel="Delete"
        cancelLabel="Keep record"
        loading={busy}
        onConfirm={remove}
        onClose={() => setDeleting(null)}
      >
        This cannot be undone. Records used by a trip or booking cannot be deleted.
      </ConfirmModal>
    </div>
  )
}
