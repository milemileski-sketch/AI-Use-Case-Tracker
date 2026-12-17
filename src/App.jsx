import { isSupabaseConfigured } from './lib/supabaseClient'

// Temporary landing page for the project-setup stage.
// Real routes (login, dashboard, review, analytics) arrive in later stages.
export default function App() {
  return (
    <main className="flex min-h-screen items-center justify-center p-6">
      <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-8 shadow-sm">
        <h1 className="text-2xl font-semibold text-slate-900">AI Use-Case Tracker</h1>
        <p className="mt-2 text-slate-600">Project setup complete. Features coming soon.</p>
        <p
          className={`mt-6 rounded-lg px-4 py-3 text-sm ${
            isSupabaseConfigured
              ? 'bg-green-50 text-green-800'
              : 'bg-amber-50 text-amber-800'
          }`}
        >
          {isSupabaseConfigured
            ? 'Supabase environment variables found.'
            : 'Supabase is not configured: copy .env.example to .env and add your project URL and anon key.'}
        </p>
      </div>
    </main>
  )
}
