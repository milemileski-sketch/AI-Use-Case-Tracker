import { Navigate, Outlet } from 'react-router-dom'
import { useAuth } from '../../hooks/useAuth'

// UX only: hides pages a role cannot use. The database (RLS) is what
// actually stops a non-manager from reading or reviewing other users' data.
export function RoleRoute({ role }) {
  const { profile } = useAuth()

  if (profile?.role !== role) return <Navigate to="/dashboard" replace />

  return <Outlet />
}
