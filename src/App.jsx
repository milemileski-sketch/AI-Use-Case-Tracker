import { Navigate, Route, Routes } from 'react-router-dom'
import { GuestRoute } from './components/auth/GuestRoute'
import { ProtectedRoute } from './components/auth/ProtectedRoute'
import { RoleRoute } from './components/auth/RoleRoute'
import { AppLayout } from './components/layout/AppLayout'
import { Alert } from './components/ui/Alert'
import { AuthProvider } from './context/AuthProvider'
import AnalyticsPage from './pages/AnalyticsPage'
import DashboardPage from './pages/DashboardPage'
import EditUseCasePage from './pages/EditUseCasePage'
import LoginPage from './pages/LoginPage'
import NewUseCasePage from './pages/NewUseCasePage'
import NotFoundPage from './pages/NotFoundPage'
import ReviewPage from './pages/ReviewPage'
import SignupPage from './pages/SignupPage'
import { isSupabaseConfigured } from './services/authService'
import { ROLES } from './utils/constants'

export default function App() {
  if (!isSupabaseConfigured) {
    return (
      <main className="flex min-h-screen items-center justify-center p-6">
        <Alert variant="warning" title="Supabase is not configured" className="max-w-md">
          Copy <code>.env.example</code> to <code>.env</code>, set <code>VITE_SUPABASE_URL</code> and{' '}
          <code>VITE_SUPABASE_ANON_KEY</code>, then restart the dev server.
        </Alert>
      </main>
    )
  }

  return (
    <AuthProvider>
      <Routes>
        <Route element={<GuestRoute />}>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/signup" element={<SignupPage />} />
        </Route>

        <Route element={<ProtectedRoute />}>
          <Route element={<AppLayout />}>
            <Route path="/dashboard" element={<DashboardPage />} />
            <Route path="/use-cases/new" element={<NewUseCasePage />} />
            <Route path="/use-cases/:id/edit" element={<EditUseCasePage />} />

            <Route element={<RoleRoute role={ROLES.MANAGER} />}>
              <Route path="/review" element={<ReviewPage />} />
              <Route path="/analytics" element={<AnalyticsPage />} />
            </Route>
          </Route>
        </Route>

        <Route path="/" element={<Navigate to="/dashboard" replace />} />
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </AuthProvider>
  )
}
