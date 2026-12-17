import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '../../hooks/useAuth'
import { Alert } from '../ui/Alert'
import { Button } from '../ui/Button'
import { Spinner } from '../ui/Spinner'

// Only signed-in users with a loaded profile get past this route.
export function ProtectedRoute() {
  const { session, profile, profileError, loading, reloadProfile, signOut } = useAuth()
  const location = useLocation()

  if (loading) return <Spinner fullPage />

  if (!session) return <Navigate to="/login" replace state={{ from: location }} />

  if (!profile) {
    return (
      <div className="flex min-h-screen items-center justify-center p-6">
        <div className="w-full max-w-md space-y-4">
          <Alert title="We couldn't load your account">
            {profileError || 'Please try again.'}
          </Alert>
          <div className="flex gap-3">
            <Button onClick={reloadProfile}>Try again</Button>
            <Button variant="secondary" onClick={() => signOut().catch(console.error)}>
              Sign out
            </Button>
          </div>
        </div>
      </div>
    )
  }

  return <Outlet />
}
