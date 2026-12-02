// Pages marked * in Figure E open only after login with the right role. Guests go to Login.
import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAuthStore, HOME_BY_ROLE } from '../../store/authStore'

export default function ProtectedRoute({ roles }) {
  const user = useAuthStore((s) => s.user)
  const location = useLocation()

  if (!user) {
    return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />
  }
  if (roles && !roles.includes(user.role)) {
    return <Navigate to={HOME_BY_ROLE[user.role]} replace />
  }
  return <Outlet />
}
