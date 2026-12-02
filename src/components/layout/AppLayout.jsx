// Layout for public, passenger and conductor pages.
import { Suspense } from 'react'
import { Outlet, Link, useLocation } from 'react-router-dom'
import NavBar from './NavBar'
import BottomTabs from './BottomTabs'
import Logo from './Logo'
import { useAuthStore } from '../../store/authStore'
import { Loading } from '../ui/Feedback'

function Footer() {
  const user = useAuthStore((s) => s.user)
  return (
    <footer className="mt-16 hidden border-t border-line bg-white/60 md:block">
      <div className="page grid grid-cols-[1.5fr_1fr_1fr] gap-10 py-10 text-sm">
        <div>
          <Logo />
          <p className="mt-3 max-w-xs text-muted">
            Bus tickets from Tanza, Cavite to PITX, Cubao, Tagaytay and Baguio. Pick your seat online and board with a
            QR e-ticket.
          </p>
        </div>
        <div>
          <p className="font-bold">Travel</p>
          <ul className="mt-3 space-y-2 text-muted">
            <li>
              <Link to="/" className="hover:text-brand-700">
                Search trips
              </Link>
            </li>
            <li>
              <Link to="/my-bookings" className="hover:text-brand-700">
                My Bookings
              </Link>
            </li>
            <li>
              <Link to={user ? '/profile' : '/register'} className="hover:text-brand-700">
                {user ? 'Profile' : 'Create account'}
              </Link>
            </li>
          </ul>
        </div>
        <div>
          <p className="font-bold">Terminal</p>
          <ul className="mt-3 space-y-2 text-muted">
            <li>Tanza Integrated Terminal, Cavite</li>
            <li>Pay-at-terminal bookings: pay at the counter 1 hour before departure</li>
          </ul>
        </div>
      </div>
      <div className="border-t border-line py-4 text-center text-xs text-muted">
        DCIT 26 Final Laboratory · Cavite State University – Tanza Campus
      </div>
    </footer>
  )
}

export default function AppLayout() {
  const { pathname } = useLocation()
  return (
    <div className="flex min-h-dvh flex-col">
      <NavBar />
      <main className="flex-1 pt-5 pb-32 md:pt-8 md:pb-0">
        <Suspense fallback={<Loading />}>
          <div key={pathname} className="page-in">
            <Outlet />
          </div>
        </Suspense>
      </main>
      <Footer />
      <BottomTabs />
    </div>
  )
}
