import { useEffect, useMemo, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { StatCard } from '../components/analytics/StatCard'
import { Alert } from '../components/ui/Alert'
import { Button } from '../components/ui/Button'
import { EmptyState } from '../components/ui/EmptyState'
import { Modal } from '../components/ui/Modal'
import { Spinner } from '../components/ui/Spinner'
import { StatusFilter } from '../components/use-cases/StatusFilter'
import { UseCaseCard } from '../components/use-cases/UseCaseCard'
import { useAuth } from '../hooks/useAuth'
import { useMyUseCases } from '../hooks/useMyUseCases'
import { STATUSES } from '../utils/constants'
import { formatHours } from '../utils/format'

const newUseCaseLinkClass =
  'inline-flex items-center justify-center rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-indigo-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600'

export default function DashboardPage() {
  const { user, profile } = useAuth()
  const location = useLocation()
  const navigate = useNavigate()
  const { useCases, loading, error, reload, remove } = useMyUseCases(user.id)
  const [statusFilter, setStatusFilter] = useState('all')
  const [toDelete, setToDelete] = useState(null)
  const [deleting, setDeleting] = useState(false)
  const [deleteError, setDeleteError] = useState('')
  const [flash, setFlash] = useState(location.state?.message ?? '')

  // Drop the one-time message from history so it doesn't come back on refresh.
  useEffect(() => {
    if (location.state?.message) navigate(location.pathname, { replace: true, state: null })
  }, [location, navigate])

  const stats = useMemo(() => {
    const count = (status) => useCases.filter((useCase) => useCase.status === status).length
    const approvedHours = useCases
      .filter((useCase) => useCase.status === STATUSES.APPROVED)
      .reduce((sum, useCase) => sum + Number(useCase.weekly_hours_saved), 0)

    return {
      all: useCases.length,
      pending: count(STATUSES.PENDING),
      approved: count(STATUSES.APPROVED),
      rejected: count(STATUSES.REJECTED),
      approvedHours,
    }
  }, [useCases])

  const visible =
    statusFilter === 'all' ? useCases : useCases.filter((useCase) => useCase.status === statusFilter)

  function openDelete(useCase) {
    setDeleteError('')
    setToDelete(useCase)
  }

  async function confirmDelete() {
    setDeleting(true)
    setDeleteError('')
    try {
      await remove(toDelete.id)
      setFlash(`“${toDelete.title}” was deleted.`)
      setToDelete(null)
    } catch (err) {
      setDeleteError(err.message)
    } finally {
      setDeleting(false)
    }
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">My AI use cases</h1>
          <p className="mt-1 text-slate-600">
            Hi {profile.full_name.split(' ')[0]}, register how you use AI and the time it saves you.
          </p>
        </div>
        <Link to="/use-cases/new" className={newUseCaseLinkClass}>
          New use case
        </Link>
      </div>

      {flash && (
        <Alert variant="success">
          <div className="flex items-start justify-between gap-4">
            <span>{flash}</span>
            <button
              type="button"
              onClick={() => setFlash('')}
              className="font-semibold text-green-800 hover:text-green-900"
              aria-label="Dismiss message"
            >
              ✕
            </button>
          </div>
        </Alert>
      )}

      <section aria-label="Your totals" className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Use cases" value={loading ? '–' : stats.all} />
        <StatCard label="Pending review" value={loading ? '–' : stats.pending} />
        <StatCard label="Approved" value={loading ? '–' : stats.approved} />
        <StatCard
          label="Approved time saved"
          value={loading ? '–' : `${formatHours(stats.approvedHours)} / week`}
          hint="From approved use cases only"
        />
      </section>

      <section aria-label="Your use cases" className="space-y-4">
        {loading ? (
          <div className="py-12">
            <Spinner label="Loading your use cases…" />
          </div>
        ) : error ? (
          <Alert title="Could not load your use cases">
            <p>{error}</p>
            <Button variant="secondary" className="mt-3" onClick={reload}>
              Try again
            </Button>
          </Alert>
        ) : useCases.length === 0 ? (
          <EmptyState
            title="No use cases yet"
            description="Tell us how you use AI tools at work, like drafting emails, writing code or summarising meetings, and how much time it saves you each week."
            action={
              <Link to="/use-cases/new" className={newUseCaseLinkClass}>
                Add your first use case
              </Link>
            }
          />
        ) : (
          <>
            <StatusFilter value={statusFilter} onChange={setStatusFilter} counts={stats} />
            {visible.length === 0 ? (
              <EmptyState title={`No ${statusFilter} use cases`} description="Try another filter." />
            ) : (
              <ul className="grid gap-4 md:grid-cols-2">
                {visible.map((useCase) => (
                  <li key={useCase.id}>
                    <UseCaseCard useCase={useCase} onDelete={openDelete} />
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
      </section>

      <Modal
        open={Boolean(toDelete)}
        title="Delete this use case?"
        onClose={() => !deleting && setToDelete(null)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setToDelete(null)} disabled={deleting}>
              Cancel
            </Button>
            <Button variant="danger" onClick={confirmDelete} loading={deleting}>
              Delete
            </Button>
          </>
        }
      >
        {deleteError && <Alert className="mb-3">{deleteError}</Alert>}
        <p>
          “{toDelete?.title}” will be permanently deleted. This cannot be undone.
        </p>
      </Modal>
    </div>
  )
}
