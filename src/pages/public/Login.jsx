// Figure B. One login page for all three users. The account role decides which page opens.
import { useState } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { readError } from '../../lib/api'
import { useAuthStore, HOME_BY_ROLE } from '../../store/authStore'
import { TextField } from '../../components/ui/Field'
import Button from '../../components/ui/Button'
import { Notice } from '../../components/ui/Feedback'
import Logo from '../../components/layout/Logo'
import { EyeClosedIcon, EyeIcon, LockKeyholeIcon, LetterIcon } from '../../components/icons'

// Demo logins are shown while developing. On the public site they stay hidden unless
// VITE_SHOW_DEMO=true is set, so strangers cannot sign in as the admin.
const SHOW_DEMO = import.meta.env.DEV || import.meta.env.VITE_SHOW_DEMO === 'true'

const DEMO = [
  { role: 'Passenger', email: 'juan@busticket.ph' },
  { role: 'Admin', email: 'admin@busticket.ph' },
  { role: 'Conductor', email: 'maria@busticket.ph' },
]

export default function Login() {
  const login = useAuthStore((s) => s.login)
  const user = useAuthStore((s) => s.user)
  const navigate = useNavigate()
  const location = useLocation()
  const from = location.state?.from
  const justRegistered = location.state?.registered

  const [form, setForm] = useState({ email: location.state?.email || '', password: '' })
  const [errors, setErrors] = useState({})
  const [message, setMessage] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)

  if (user && !loading) return <Navigate to={HOME_BY_ROLE[user.role]} replace />

  const update = (key) => (e) => {
    setForm((f) => ({ ...f, [key]: e.target.value }))
    setErrors((er) => ({ ...er, [key]: undefined }))
  }

  const submit = async (e) => {
    e.preventDefault()
    // Both fields filled?
    const missing = {}
    if (!form.email.trim()) missing.email = 'Email is required.'
    if (!form.password) missing.password = 'Password is required.'
    if (Object.keys(missing).length) {
      setErrors(missing)
      return
    }
    setLoading(true)
    setMessage('')
    try {
      const u = await login(form.email, form.password)
      // Role? Passenger goes back to the trip being booked, if any.
      const target = u.role === 'passenger' && from ? from : HOME_BY_ROLE[u.role]
      navigate(target, { replace: true })
    } catch (err) {
      const { message: msg, fields } = readError(err)
      setErrors(fields)
      setMessage(msg)
      setForm((f) => ({ ...f, password: '' }))
      setLoading(false)
    }
  }

  return (
    <div className="page grid min-h-[70dvh] items-center gap-10 md:grid-cols-2">
      <div className="hidden md:block">
        <div className="hero-gradient rounded-[40px] p-10 text-white">
          <Logo light />
          <h1 className="mt-10 text-4xl leading-tight font-extrabold tracking-tight">
            One login for passengers, conductors and terminal staff
          </h1>
          <p className="mt-4 text-white/90">Your account decides what you see after you log in.</p>
          {SHOW_DEMO && (
            <div className="mt-8 grid gap-2 text-sm">
              {DEMO.map((d) => (
                <button
                  key={d.email}
                  type="button"
                  onClick={() => setForm({ email: d.email, password: 'password123' })}
                  className="flex items-center justify-between rounded-2xl bg-white/15 px-4 py-3 text-left hover:bg-white/25"
                >
                  <span className="font-semibold">{d.role}</span>
                  <span className="text-white/90">{d.email}</span>
                </button>
              ))}
              <p className="mt-1 text-xs text-white/90">
                Demo accounts · password: password123 · click one to fill the form
              </p>
            </div>
          )}
        </div>
      </div>

      <div className="mx-auto w-full max-w-md">
        <div className="mb-8 flex justify-center md:hidden">
          <Logo />
        </div>
        <div className="card p-6 sm:p-8">
          <h2 className="text-2xl font-extrabold tracking-tight">Log in</h2>
          <p className="mt-1 text-sm text-muted">
            {from ? 'Log in to pick your seats.' : 'Welcome back. Enter your email and password.'}
          </p>

          <form onSubmit={submit} noValidate className="mt-6 grid gap-4">
            {justRegistered && <Notice tone="success">Account created. You can log in now.</Notice>}
            <Notice tone="error">{message}</Notice>
            <TextField
              label="Email"
              type="email"
              autoComplete="email"
              icon={<LetterIcon size={20} />}
              value={form.email}
              onChange={update('email')}
              error={errors.email}
            />
            <div className="relative">
              <TextField
                label="Password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                icon={<LockKeyholeIcon size={20} />}
                inputClassName="pr-12"
                value={form.password}
                onChange={update('password')}
                error={errors.password}
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute top-[28px] right-2 grid size-11 place-items-center rounded-full text-muted hover:bg-mist"
              >
                {showPassword ? <EyeClosedIcon size={20} /> : <EyeIcon size={20} />}
              </button>
            </div>
            <Button type="submit" size="lg" loading={loading} className="mt-2 w-full">
              Log in
            </Button>
          </form>

          <p className="mt-6 text-center text-sm text-muted">
            No account yet?{' '}
            <Link to="/register" state={{ from }} className="font-semibold text-brand-700 hover:underline">
              Create a passenger account
            </Link>
          </p>
        </div>

        {SHOW_DEMO && (
          <div className="mt-5 grid gap-2 md:hidden">
            <p className="text-center text-xs text-muted">Demo accounts · password: password123</p>
            <div className="flex flex-wrap justify-center gap-2">
              {DEMO.map((d) => (
                <button
                  key={d.email}
                  type="button"
                  onClick={() => setForm({ email: d.email, password: 'password123' })}
                  className="press h-11 rounded-full bg-white px-4 text-sm font-semibold shadow-sm"
                >
                  {d.role}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
