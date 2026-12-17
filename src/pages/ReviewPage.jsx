import { useMemo, useState } from 'react'
import { Alert } from '../components/ui/Alert'
import { Button } from '../components/ui/Button'
import { EmptyState } from '../components/ui/EmptyState'
import { Spinner } from '../components/ui/Spinner'
import { ReviewCard } from '../components/use-cases/ReviewCard'
import { ReviewFilters } from '../components/use-cases/ReviewFilters'
import { ReviewModal } from '../components/use-cases/ReviewModal'
import { StatusFilter } from '../components/use-cases/StatusFilter'
import { useAllUseCases } from '../hooks/useAllUseCases'
import { useAuth } from '../hooks/useAuth'
import { reviewUseCase } from '../services/useCasesService'
import { STATUSES } from '../utils/constants'

const EMPTY_FILTERS = { search: '', aiTool: '', category: '' }

export default function ReviewPage() {
  const { user } = useAuth()
  const { useCases, loading, error, reload, replace } = useAllUseCases()
  const [statusFilter, setStatusFilter] = useState(STATUSES.PENDING)
  const [filters, setFilters] = useState(EMPTY_FILTERS)
  const [reviewing, setReviewing] = useState(null) // { useCase, decision }
  const [flash, setFlash] = useState('')

  // Tool, category and search apply first; status counts are shown on that result.
  const matching = useMemo(() => {
    const search = filters.search.trim().toLowerCase()
    return useCases.filter(
      (useCase) =>
        (!filters.aiTool || useCase.ai_tool === filters.aiTool) &&
        (!filters.category || useCase.category === filters.category) &&
        (!search || useCase.title.toLowerCase().includes(search)),
    )
  }, [useCases, filters])

  const counts = useMemo(() => {
    const count = (status) => matching.filter((useCase) => useCase.status === status).length
    return {
      all: matching.length,
      pending: count(STATUSES.PENDING),
      approved: count(STATUSES.APPROVED),
      rejected: count(STATUSES.REJECTED),
    }
  }, [matching])

  const visible =
    statusFilter === 'all' ? matching : matching.filter((useCase) => useCase.status === statusFilter)

  const hasExtraFilters = Boolean(filters.search || filters.aiTool || filters.category)

  async function handleReview({ status, comment }) {
    const updated = await reviewUseCase(reviewing.useCase.id, { status, comment })
    replace(updated)
    setReviewing(null)
    setFlash(`“${updated.title}” was ${updated.status}.`)
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Review use cases</h1>
        <p className="mt-1 text-slate-600">Approve or reject the AI use cases your colleagues submit.</p>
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

      {loading ? (
        <div className="py-12">
          <Spinner label="Loading use cases…" />
        </div>
      ) : error ? (
        <Alert title="Could not load use cases">
          <p>{error}</p>
          <Button variant="secondary" className="mt-3" onClick={reload}>
            Try again
          </Button>
        </Alert>
      ) : useCases.length === 0 ? (
        <EmptyState
          title="No use cases yet"
          description="When employees submit AI use cases, they will appear here for review."
        />
      ) : (
        <>
          <section aria-label="Filters" className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <ReviewFilters filters={filters} onChange={setFilters} />
            <div className="flex flex-wrap items-center justify-between gap-3">
              <StatusFilter value={statusFilter} onChange={setStatusFilter} counts={counts} />
              {hasExtraFilters && (
                <Button variant="ghost" onClick={() => setFilters(EMPTY_FILTERS)}>
                  Clear filters
                </Button>
              )}
            </div>
          </section>

          {visible.length === 0 ? (
            <EmptyState
              title={statusFilter === STATUSES.PENDING && !hasExtraFilters ? 'All caught up!' : 'No matching use cases'}
              description={
                statusFilter === STATUSES.PENDING && !hasExtraFilters
                  ? 'There are no use cases waiting for review.'
                  : 'Try changing the filters.'
              }
            />
          ) : (
            <ul className="space-y-4">
              {visible.map((useCase) => (
                <li key={useCase.id}>
                  <ReviewCard
                    useCase={useCase}
                    isOwn={useCase.user_id === user.id}
                    onReview={(item, decision) => setReviewing({ useCase: item, decision })}
                  />
                </li>
              ))}
            </ul>
          )}
        </>
      )}

      {reviewing && (
        <ReviewModal
          key={reviewing.useCase.id}
          useCase={reviewing.useCase}
          initialDecision={reviewing.decision}
          onClose={() => setReviewing(null)}
          onSubmit={handleReview}
        />
      )}
    </div>
  )
}
