import { STATUSES } from '../../utils/constants'
import { formatDate, formatHours } from '../../utils/format'
import { Badge } from '../ui/Badge'
import { Button } from '../ui/Button'
import { StatusBadge } from './StatusBadge'

const COMMENT_STYLES = {
  [STATUSES.APPROVED]: 'border-green-200 bg-green-50',
  [STATUSES.REJECTED]: 'border-red-200 bg-red-50',
}

// One use case on the manager review page.
// onReview(useCase, decision) opens the review dialog.
export function ReviewCard({ useCase, isOwn, onReview }) {
  const isPending = useCase.status === STATUSES.PENDING
  const submitter = useCase.submitter

  return (
    <article className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="font-semibold break-words text-slate-900">{useCase.title}</h3>
            <StatusBadge status={useCase.status} />
            {isOwn && <Badge color="indigo">Your use case</Badge>}
          </div>
          <p className="mt-1 text-sm text-slate-500">
            {submitter?.full_name ?? 'Unknown user'}
            {submitter?.department?.name && ` · ${submitter.department.name}`} · Submitted{' '}
            {formatDate(useCase.created_at)}
          </p>
        </div>

        {!isOwn && (
          <div className="flex shrink-0 gap-2">
            {isPending ? (
              <>
                <Button variant="secondary" onClick={() => onReview(useCase, STATUSES.REJECTED)}>
                  Reject
                </Button>
                <Button onClick={() => onReview(useCase, STATUSES.APPROVED)}>Approve</Button>
              </>
            ) : (
              <Button variant="secondary" onClick={() => onReview(useCase, useCase.status)}>
                Change decision
              </Button>
            )}
          </div>
        )}
      </div>

      <p className="mt-3 text-sm break-words whitespace-pre-line text-slate-600">{useCase.description}</p>

      <dl className="mt-4 flex flex-wrap gap-x-6 gap-y-2 text-sm">
        <div>
          <dt className="text-slate-500">AI tool</dt>
          <dd className="font-medium text-slate-900">{useCase.ai_tool}</dd>
        </div>
        <div>
          <dt className="text-slate-500">Category</dt>
          <dd className="font-medium text-slate-900">{useCase.category}</dd>
        </div>
        <div>
          <dt className="text-slate-500">Saves</dt>
          <dd className="font-medium text-slate-900">{formatHours(useCase.weekly_hours_saved)} / week</dd>
        </div>
      </dl>

      {!isPending && (
        <div
          className={`mt-4 rounded-lg border px-3 py-2 text-sm ${COMMENT_STYLES[useCase.status] ?? 'border-slate-200 bg-slate-50'}`}
        >
          <p className="text-slate-700">
            <span className="font-medium capitalize text-slate-900">{useCase.status}</span>
            {useCase.reviewer?.full_name && ` by ${useCase.reviewer.full_name}`}
            {useCase.reviewed_at && ` on ${formatDate(useCase.reviewed_at)}`}
          </p>
          {useCase.manager_comment && (
            <p className="mt-1 break-words whitespace-pre-line text-slate-700">“{useCase.manager_comment}”</p>
          )}
        </div>
      )}

      {isOwn && isPending && (
        <p className="mt-4 text-xs text-slate-500">Another manager needs to review your own use cases.</p>
      )}
    </article>
  )
}
