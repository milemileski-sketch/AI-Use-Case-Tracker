import { Badge } from '../components/ui/Badge'
import { useAuth } from '../hooks/useAuth'

// Employee dashboard. The use case list and totals arrive in the
// feature/employee-use-cases stage.
export default function DashboardPage() {
  const { profile, isManager } = useAuth()
  const firstName = profile.full_name.split(' ')[0]

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Welcome, {firstName}</h1>
        <p className="mt-1 text-slate-600">Here you will register and track your AI use cases.</p>
      </div>

      <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="text-base font-semibold text-slate-900">Your account</h2>
        <dl className="mt-4 grid gap-4 text-sm sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <dt className="text-slate-500">Name</dt>
            <dd className="mt-1 font-medium text-slate-900">{profile.full_name}</dd>
          </div>
          <div>
            <dt className="text-slate-500">Email</dt>
            <dd className="mt-1 font-medium break-all text-slate-900">{profile.email}</dd>
          </div>
          <div>
            <dt className="text-slate-500">Department</dt>
            <dd className="mt-1 font-medium text-slate-900">{profile.department?.name ?? 'Not set'}</dd>
          </div>
          <div>
            <dt className="text-slate-500">Role</dt>
            <dd className="mt-1">
              <Badge color={isManager ? 'indigo' : 'slate'}>{profile.role}</Badge>
            </dd>
          </div>
        </dl>
      </section>

      <section className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center">
        <h2 className="text-base font-semibold text-slate-900">No use cases yet</h2>
        <p className="mt-1 text-sm text-slate-600">Registering AI use cases is coming in the next update.</p>
      </section>
    </div>
  )
}
