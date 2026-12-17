import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '../../hooks/useAuth'
import { Spinner } from '../ui/Spinner'

// Login and signup pages: signed-in users are sent on to the app,
// back to the page they originally asked for if there was one.
export function GuestRoute() {
  const { session, loading } = useAuth()
  const location = useLocation()

  if (loading) return <Spinner fullPage />

  if (session) {
    const from = location.state?.from?.pathname ?? '/dashboard'
    return <Navigate to={from} replace />
  }

  return <Outlet />
}
