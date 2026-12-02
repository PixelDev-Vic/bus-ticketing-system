// Mobile tab bar with a raised centre button (from the mobile reference design).
import { useState } from 'react'
import { NavLink, useNavigate } from 'react-router-dom'
import Modal from '../ui/Modal'
import {
  AddBold,
  HomeIcon,
  HomeBold,
  LoginIcon,
  LogoutIcon,
  QrCodeBold,
  TicketIcon,
  TicketBold,
  UserCircleIcon,
  UserBold,
  WidgetIcon,
  WidgetBold,
} from '../icons'
import { useAuthStore } from '../../store/authStore'

function Tab({ to, label, icon: Icon, activeIcon: Active, end, onClick }) {
  const inner = (active) => (
    <>
      {active ? <Active size={24} /> : <Icon size={24} />}
      <span className="text-[11px] font-semibold">{label}</span>
    </>
  )
  const cls = (active) =>
    `press flex flex-1 flex-col items-center gap-1 py-2 ${active ? 'text-brand-600' : 'text-muted'}`
  if (onClick) {
    return (
      <button type="button" onClick={onClick} className={cls(false)}>
        {inner(false)}
      </button>
    )
  }
  return (
    <NavLink to={to} end={end} className={({ isActive }) => cls(isActive)}>
      {({ isActive }) => inner(isActive)}
    </NavLink>
  )
}

export function AccountSheet({ open, onClose, links = [] }) {
  const user = useAuthStore((s) => s.user)
  const logout = useAuthStore((s) => s.logout)
  const navigate = useNavigate()
  const go = (to) => {
    onClose()
    navigate(to)
  }
  return (
    <Modal open={open} onClose={onClose} title={user ? user.name : 'Menu'}>
      <div className="flex flex-col gap-1">
        {links.map((l) => (
          <button
            key={l.to}
            onClick={() => go(l.to)}
            className="flex items-center gap-3 rounded-2xl px-3 py-3 text-left font-semibold hover:bg-brand-50"
          >
            <l.icon size={22} className="text-brand-600" /> {l.label}
          </button>
        ))}
        <button
          onClick={() => {
            logout()
            go('/login')
          }}
          className="flex items-center gap-3 rounded-2xl px-3 py-3 text-left font-semibold text-red-600 hover:bg-red-50"
        >
          <LogoutIcon size={22} /> Logout
        </button>
      </div>
    </Modal>
  )
}

export default function BottomTabs() {
  const user = useAuthStore((s) => s.user)
  const logout = useAuthStore((s) => s.logout)
  const navigate = useNavigate()
  const [sheet, setSheet] = useState(false)
  const signOut = () => {
    logout()
    navigate('/login')
  }
  const role = user?.role

  const fab =
    role === 'conductor'
      ? { label: 'Scan ticket', icon: QrCodeBold, to: '/conductor?scan=1' }
      : { label: 'Book a trip', icon: AddBold, to: '/?book=1' }

  const left = [
    { to: '/', label: 'Home', icon: HomeIcon, activeIcon: HomeBold, end: true },
    role === 'conductor'
      ? { to: '/conductor', label: 'Boarding', icon: WidgetIcon, activeIcon: WidgetBold }
      : { to: '/my-bookings', label: 'Bookings', icon: TicketIcon, activeIcon: TicketBold },
  ]
  // Conductors only need Profile and Logout; passengers get their dashboard plus an Account menu.
  const right =
    role === 'conductor'
      ? [
          { to: '/profile', label: 'Profile', icon: UserCircleIcon, activeIcon: UserBold },
          { label: 'Logout', icon: LogoutIcon, activeIcon: LogoutIcon, onClick: signOut },
        ]
      : [
          { to: '/dashboard', label: 'Dashboard', icon: WidgetIcon, activeIcon: WidgetBold },
          user
            ? { label: 'Account', icon: UserCircleIcon, activeIcon: UserBold, onClick: () => setSheet(true) }
            : { to: '/login', label: 'Login', icon: LoginIcon, activeIcon: LoginIcon },
        ]

  return (
    <>
      <nav
        className="fixed inset-x-0 bottom-0 z-40 md:hidden"
        style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
        aria-label="Main"
      >
        <div className="relative mx-3 mb-3 flex items-end rounded-[28px] border border-white/80 bg-white/95 px-2 shadow-[0_-8px_32px_-12px_rgb(15_98_234/0.35)]">
          {left.map((t) => (
            <Tab key={t.label} {...t} />
          ))}
          <div className="flex flex-1 justify-center">
            <button
              onClick={() => navigate(fab.to)}
              aria-label={fab.label}
              className="press -mt-7 mb-2 grid size-16 place-items-center rounded-full border-4 border-white bg-gradient-to-b from-brand-500 to-brand-700 text-white shadow-(--shadow-float)"
            >
              <fab.icon size={28} />
            </button>
          </div>
          {right.map((t) => (
            <Tab key={t.label} {...t} />
          ))}
        </div>
      </nav>
      <AccountSheet
        open={sheet}
        onClose={() => setSheet(false)}
        links={[{ to: '/profile', label: 'Profile', icon: UserCircleIcon }]}
      />
    </>
  )
}
