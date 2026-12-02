// Profile *: view and update your name, mobile no. and password.
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import api, { readError } from '../../lib/api'
import { useAuthStore } from '../../store/authStore'
import PageHeader from '../../components/layout/PageHeader'
import { TextField } from '../../components/ui/Field'
import Button from '../../components/ui/Button'
import { Notice } from '../../components/ui/Feedback'
import { LetterIcon, LockKeyholeIcon, LogoutIcon, SmartphoneIcon, UserIcon } from '../../components/icons'
import { validateAccountForm } from '../../lib/validation'

const ROLE_LABEL = { passenger: 'Passenger', admin: 'Admin', conductor: 'Conductor' }

export default function Profile() {
  const user = useAuthStore((s) => s.user)
  const setUser = useAuthStore((s) => s.setUser)
  const logout = useAuthStore((s) => s.logout)
  const navigate = useNavigate()
  const [form, setForm] = useState({
    name: user.name,
    email: user.email,
    mobile: user.mobile || '',
    password: '',
    confirm: '',
  })
  const [errors, setErrors] = useState({})
  const [message, setMessage] = useState({ tone: 'success', text: '' })
  const [saving, setSaving] = useState(false)

  const update = (key) => (e) => {
    setForm((f) => ({ ...f, [key]: e.target.value }))
    setErrors((er) => ({ ...er, [key]: undefined }))
  }

  const save = async (e) => {
    e.preventDefault()
    const problems = validateAccountForm(form, { requirePassword: false })
    if (Object.keys(problems).length) {
      setErrors(problems)
      return
    }
    setSaving(true)
    setMessage({ text: '' })
    try {
      const { data } = await api.put('/auth/me', {
        name: form.name,
        mobile: form.mobile,
        password: form.password || undefined,
      })
      setUser(data)
      setForm((f) => ({ ...f, password: '', confirm: '' }))
      setMessage({ tone: 'success', text: 'Profile saved.' })
    } catch (err) {
      const { message: text, fields } = readError(err)
      setErrors(fields)
      setMessage({ tone: 'error', text })
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="page max-w-2xl!">
      <PageHeader title="Profile" back />
      <div className="card p-6 sm:p-8">
        <div className="flex items-center gap-4">
          <span className="grid size-16 place-items-center rounded-full bg-ink text-2xl font-bold text-white ring-4 ring-brand-100">
            {user.name.charAt(0)}
          </span>
          <div>
            <p className="text-lg font-bold">{user.name}</p>
            <span className="tag mt-1">{ROLE_LABEL[user.role]}</span>
          </div>
        </div>

        <form onSubmit={save} noValidate className="mt-8 grid gap-4">
          <Notice tone={message.tone}>{message.text}</Notice>
          <TextField
            label="Full name"
            icon={<UserIcon size={20} />}
            value={form.name}
            onChange={update('name')}
            error={errors.name}
          />
          <TextField
            label="Email"
            icon={<LetterIcon size={20} />}
            value={form.email}
            disabled
            hint="Email cannot be changed."
          />
          <TextField
            label="Mobile no."
            type="tel"
            icon={<SmartphoneIcon size={20} />}
            value={form.mobile}
            onChange={update('mobile')}
            error={errors.mobile}
          />
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField
              label="New password"
              type="password"
              icon={<LockKeyholeIcon size={20} />}
              autoComplete="new-password"
              hint="Leave blank to keep it"
              value={form.password}
              onChange={update('password')}
              error={errors.password}
            />
            <TextField
              label="Confirm new password"
              type="password"
              autoComplete="new-password"
              value={form.confirm}
              onChange={update('confirm')}
              error={errors.confirm}
            />
          </div>
          <div className="mt-2 flex flex-col-reverse gap-3 sm:flex-row sm:justify-between">
            <Button
              type="button"
              variant="danger"
              onClick={() => {
                logout()
                navigate('/login')
              }}
            >
              <LogoutIcon size={18} /> Logout
            </Button>
            <Button type="submit" loading={saving}>
              Save changes
            </Button>
          </div>
        </form>
      </div>
    </div>
  )
}
