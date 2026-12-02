// Admin layout (Figure D1): sidebar on desktop, bottom tabs + "More" sheet on mobile.
import { Suspense, useState } from 'react'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import Logo from './Logo'
import { Loading } from '../ui/Feedback'
import { AccountSheet } from './BottomTabs'
import {
  BusIcon,
  ChartSquareIcon,
  ChartBold,
  ClipboardListIcon,
  ClipboardBold,
  HamburgerMenuIcon,
  HomeIcon,
  LogoutIcon,
  RouteIcon,
  RouteBold,
  UsersGroupRoundedIcon,
  UsersBold,
  WidgetIcon,
  WidgetBold,
  BusBold,
  CalendarIcon,
} from '../icons'
import { useAuthStore } from '../../store/authStore'

const MODULES = [
  { to: '/admin', label: 'Dashboard', icon: WidgetIcon, active: WidgetBold, end: true },
  { to: '/admin/buses', label: 'Buses', icon: BusIcon, active: BusBold },
  { to: '/admin/routes', label: 'Routes & fares', icon: RouteIcon, active: RouteBold },
  { to: '/admin/trips', label: 'Trips', icon: CalendarIcon, active: CalendarIcon },
  { to: '/admin/bookings', label: 'Bookings', icon: ClipboardListIcon, active: ClipboardBold },
  { to: '/admin/users', label: 'Users', icon: UsersGroupRoundedIcon, active: UsersBold },
  { to: '/admin/reports', label: 'Reports', icon: ChartSquareIcon, active: ChartBold },
]

export default function AdminShell() {
  const user = useAuthStore((s) => s.user)
  const logout = useAuthStore((s) => s.logout)
  const navigate = useNavigate()
  const [more, setMore] = useState(false)
  const { pathname } = useLocation()

  return (
    <div className="min-h-dvh md:grid md:grid-cols-[260px_1fr]">
      <aside className="sticky top-0 hidden h-dvh flex-col border-r border-white/70 bg-white/70 p-5 backdrop-blur-xl md:flex">
        <Logo to="/admin" />
        <nav className="mt-8 flex flex-col gap-1" aria-label="Admin">
          {MODULES.map((m) => (
            <NavLink
              key={m.to}
              to={m.to}
              end={m.end}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-2xl px-4 py-3 text-sm font-semibold transition-colors ${
                  isActive
                    ? 'bg-gradient-to-b from-brand-500 to-brand-700 text-white shadow-(--shadow-button)'
                    : 'text-ink/70 hover:bg-brand-50'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  {isActive ? <m.active size={20} /> : <m.icon size={20} />}
                  {m.label}
                </>
              )}
            </NavLink>
          ))}
        </nav>
        <div className="mt-auto space-y-1 border-t border-line pt-4">
          <NavLink
            to="/"
            className="flex items-center gap-3 rounded-2xl px-4 py-3 text-sm font-semibold text-ink/70 hover:bg-brand-50"
          >
            <HomeIcon size={20} /> Home
          </NavLink>
          <button
            onClick={() => {
              logout()
              navigate('/login')
            }}
            className="flex w-full items-center gap-3 rounded-2xl px-4 py-3 text-sm font-semibold text-red-600 hover:bg-red-50"
          >
            <LogoutIcon size={20} /> Logout
          </button>
          <p className="px-4 pt-2 text-xs text-muted">Signed in as {user?.name}</p>
        </div>
      </aside>

      <div className="min-w-0">
        <div className="flex items-center justify-between px-4 pt-5 md:hidden">
          <Logo to="/admin" />
          <span className="rounded-full bg-ink px-3 py-1 text-xs font-semibold text-white">Admin</span>
        </div>
        <main className="px-4 pt-6 pb-32 md:px-6 md:py-8">
          <Suspense fallback={<Loading />}>
            <div key={pathname} className="page-in">
              <Outlet />
            </div>
          </Suspense>
        </main>
      </div>

      <nav
        className="fixed inset-x-0 bottom-0 z-40 md:hidden"
        aria-label="Admin"
        style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
      >
        <div className="mx-3 mb-3 flex rounded-[28px] border border-white/80 bg-white/95 px-2 shadow-[0_-8px_32px_-12px_rgb(15_98_234/0.35)]">
          {[MODULES[0], MODULES[3], MODULES[4]].map((m) => (
            <NavLink
              key={m.to}
              to={m.to}
              end={m.end}
              className={({ isActive }) =>
                `flex flex-1 flex-col items-center gap-1 py-2.5 ${isActive ? 'text-brand-600' : 'text-muted'}`
              }
            >
              {({ isActive }) => (
                <>
                  {isActive ? <m.active size={24} /> : <m.icon size={24} />}
                  <span className="text-[11px] font-semibold">{m.label}</span>
                </>
              )}
            </NavLink>
          ))}
          <button onClick={() => setMore(true)} className="flex flex-1 flex-col items-center gap-1 py-2.5 text-muted">
            <HamburgerMenuIcon size={24} />
            <span className="text-[11px] font-semibold">More</span>
          </button>
        </div>
      </nav>
      <AccountSheet
        open={more}
        onClose={() => setMore(false)}
        links={[MODULES[1], MODULES[2], MODULES[5], MODULES[6], { to: '/', label: 'Home', icon: HomeIcon }]}
      />
    </div>
  )
}
