import { Outlet } from 'react-router-dom'
import { Navbar } from './Navbar'

// Shell for every signed-in page: navigation bar + page content.
export function AppLayout() {
  return (
    <div className="min-h-screen">
      <Navbar />
      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        <Outlet />
      </main>
    </div>
  )
}
