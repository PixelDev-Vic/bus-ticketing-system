// Figure B (R): Register — name, email, mobile no., password → passenger account → Login page.
import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import api, { readError } from '../../lib/api'
import { TextField } from '../../components/ui/Field'
import Button from '../../components/ui/Button'
import { Notice } from '../../components/ui/Feedback'
import Logo from '../../components/layout/Logo'
import { LetterIcon, LockKeyholeIcon, SmartphoneIcon, UserIcon } from '../../components/icons'
import { validateAccountForm } from '../../lib/validation'

export default function Register() {
  const navigate = useNavigate()
  const location = useLocation()
  const [form, setForm] = useState({ name: '', email: '', mobile: '', password: '', confirm: '' })
  const [errors, setErrors] = useState({})
  const [message, setMessage] = useState('')
  const [loading, setLoading] = useState(false)

  const update = (key) => (e) => {
    setForm((f) => ({ ...f, [key]: e.target.value }))
    setErrors((er) => ({ ...er, [key]: undefined }))
  }

  const submit = async (e) => {
    e.preventDefault()
    const problems = validateAccountForm(form)
    if (Object.keys(problems).length) {
      setErrors(problems)
      return
    }
    setLoading(true)
    setMessage('')
    try {
      await api.post('/auth/register', form)
      navigate('/login', { state: { registered: true, email: form.email, from: location.state?.from } })
    } catch (err) {
      const { message: msg, fields } = readError(err)
      setErrors(fields)
      setMessage(msg)
      setLoading(false)
    }
  }

  return (
    <div className="page flex justify-center">
      <div className="w-full max-w-lg">
        <div className="mb-8 flex justify-center md:hidden">
          <Logo />
        </div>
        <div className="card p-6 sm:p-8">
          <h1 className="text-2xl font-extrabold tracking-tight">Create a passenger account</h1>
          <p className="mt-1 text-sm text-muted">You need an account to pick seats and get your e-ticket.</p>

          <form onSubmit={submit} noValidate className="mt-6 grid gap-4">
            <Notice tone="error">{message}</Notice>
            <TextField
              label="Full name"
              icon={<UserIcon size={20} />}
              autoComplete="name"
              value={form.name}
              onChange={update('name')}
              error={errors.name}
            />
            <TextField
              label="Email"
              type="email"
              icon={<LetterIcon size={20} />}
              autoComplete="email"
              value={form.email}
              onChange={update('email')}
              error={errors.email}
            />
            <TextField
              label="Mobile no."
              type="tel"
              inputMode="numeric"
              placeholder="09XXXXXXXXX"
              icon={<SmartphoneIcon size={20} />}
              autoComplete="tel"
              value={form.mobile}
              onChange={update('mobile')}
              error={errors.mobile}
            />
            <div className="grid gap-4 sm:grid-cols-2">
              <TextField
                label="Password"
                type="password"
                icon={<LockKeyholeIcon size={20} />}
                autoComplete="new-password"
                hint="At least 8 characters"
                value={form.password}
                onChange={update('password')}
                error={errors.password}
              />
              <TextField
                label="Confirm password"
                type="password"
                autoComplete="new-password"
                value={form.confirm}
                onChange={update('confirm')}
                error={errors.confirm}
              />
            </div>
            <Button type="submit" size="lg" loading={loading} className="mt-2 w-full">
              Create account
            </Button>
          </form>

          <p className="mt-6 text-center text-sm text-muted">
            Already have an account?{' '}
            <Link to="/login" state={location.state} className="font-semibold text-brand-700 hover:underline">
              Log in
            </Link>
          </p>
        </div>
      </div>
    </div>
  )
}
