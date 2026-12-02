// Desktop menu bar: Home, Dashboard, Logout (Figure E).
import { NavLink, useNavigate } from 'react-router-dom'
import Logo from './Logo'
import Button from '../ui/Button'
import { LogoutIcon, UserCircleIcon } from '../icons'
import { useAuthStore, HOME_BY_ROLE } from '../../store/authStore'

const linkClass = ({ isActive }) =>
  `rounded-full px-4 py-2 text-sm font-semibold whitespace-nowrap transition-colors ${
    isActive ? 'bg-white text-brand-700 shadow-sm' : 'text-ink/70 hover:text-ink'
  }`

export default function NavBar() {
  const user = useAuthStore((s) => s.user)
  const logout = useAuthStore((s) => s.logout)
  const navigate = useNavigate()

  const signOut = () => {
    logout()
    navigate('/login')
  }

  return (
    <header className="sticky top-0 z-40 hidden md:block">
      <div className="page pt-4">
        <nav className="glass flex h-16 items-center justify-between rounded-full pr-2 pl-5 shadow-(--shadow-card)">
          <Logo compact />
          <div className="flex items-center gap-1 rounded-full bg-brand-50/70 p-1">
            <NavLink to="/" end className={linkClass}>
              Home
            </NavLink>
            <NavLink to={user ? HOME_BY_ROLE[user.role] : '/dashboard'} className={linkClass}>
              Dashboard
            </NavLink>
            {user?.role === 'passenger' && (
              <NavLink to="/my-bookings" className={linkClass}>
                My Bookings
              </NavLink>
            )}
          </div>
          {user ? (
            <div className="flex items-center gap-2">
              <NavLink
                to="/profile"
                className="flex items-center gap-2 rounded-full py-1.5 pr-3 pl-1.5 text-sm font-semibold hover:bg-white"
              >
                <span className="grid size-8 place-items-center rounded-full bg-ink text-xs font-bold text-white">
                  {user.name.charAt(0)}
                </span>
                {user.name.split(' ')[0]}
              </NavLink>
              <Button variant="dark" size="sm" onClick={signOut}>
                <LogoutIcon size={16} /> Logout
              </Button>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <Button variant="ghost" size="sm" to="/login">
                <UserCircleIcon size={18} /> Login
              </Button>
              <Button size="sm" to="/register">
                Create account
              </Button>
            </div>
          )}
        </nav>
      </div>
    </header>
  )
}
