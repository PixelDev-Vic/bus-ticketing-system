// All pages and how they connect (Figure E. Navigation Flow).
import { lazy, useEffect } from 'react'
import { Routes, Route, useLocation } from 'react-router-dom'
import AppLayout from './components/layout/AppLayout'
import AdminShell from './components/layout/AdminShell'
import ProtectedRoute from './components/layout/ProtectedRoute'

import Home from './pages/public/Home'
import SearchResults from './pages/public/SearchResults'
import Login from './pages/public/Login'
import Register from './pages/public/Register'
import NotFound from './pages/public/NotFound'

import SeatSelect from './pages/passenger/SeatSelect'
import Checkout from './pages/passenger/Checkout'
import ETicket from './pages/passenger/ETicket'
import PassengerDashboard from './pages/passenger/Dashboard'
import MyBookings from './pages/passenger/MyBookings'
import Profile from './pages/passenger/Profile'

// Staff pages load on demand, so passengers do not download them.
const AdminDashboard = lazy(() => import('./pages/admin/Dashboard'))
const Buses = lazy(() => import('./pages/admin/Buses'))
const RoutesPage = lazy(() => import('./pages/admin/Routes'))
const Trips = lazy(() => import('./pages/admin/Trips'))
const Bookings = lazy(() => import('./pages/admin/Bookings'))
const Reports = lazy(() => import('./pages/admin/Reports'))
const Users = lazy(() => import('./pages/admin/Users'))
const ConductorPage = lazy(() => import('./pages/conductor/ConductorPage'))

export default function App() {
  const { pathname } = useLocation()

  // Every new page opens at the top.
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [pathname])

  return (
    <Routes>
      <Route element={<AppLayout />}>
        {/* Public */}
        <Route path="/" element={<Home />} />
        <Route path="/search" element={<SearchResults />} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />

        {/* Passenger * */}
        <Route element={<ProtectedRoute roles={['passenger']} />}>
          <Route path="/trips/:tripId/seats" element={<SeatSelect />} />
          <Route path="/checkout" element={<Checkout />} />
          <Route path="/tickets/:bookingId" element={<ETicket />} />
          <Route path="/dashboard" element={<PassengerDashboard />} />
          <Route path="/my-bookings" element={<MyBookings />} />
        </Route>

        {/* Any logged-in user */}
        <Route element={<ProtectedRoute />}>
          <Route path="/profile" element={<Profile />} />
        </Route>

        {/* Conductor * */}
        <Route element={<ProtectedRoute roles={['conductor']} />}>
          <Route path="/conductor" element={<ConductorPage />} />
        </Route>

        <Route path="*" element={<NotFound />} />
      </Route>

      {/* Admin * */}
      <Route element={<ProtectedRoute roles={['admin']} />}>
        <Route element={<AdminShell />}>
          <Route path="/admin" element={<AdminDashboard />} />
          <Route path="/admin/buses" element={<Buses />} />
          <Route path="/admin/routes" element={<RoutesPage />} />
          <Route path="/admin/trips" element={<Trips />} />
          <Route path="/admin/bookings" element={<Bookings />} />
          <Route path="/admin/reports" element={<Reports />} />
          <Route path="/admin/users" element={<Users />} />
        </Route>
      </Route>
    </Routes>
  )
}
