import { Link } from 'react-router-dom'
import { STATUSES } from '../../utils/constants'
import { formatDate, formatHours } from '../../utils/format'
import { StatusBadge } from './StatusBadge'

const COMMENT_STYLES = {
  [STATUSES.APPROVED]: 'border-green-200 bg-green-50',
  [STATUSES.REJECTED]: 'border-red-200 bg-red-50',
}

// One use case in the employee's list. Edit/delete only while pending.
export function UseCaseCard({ useCase, onDelete }) {
  const isPending = useCase.status === STATUSES.PENDING

  return (
    <article className="flex h-full flex-col rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <h3 className="font-semibold break-words text-slate-900">{useCase.title}</h3>
        <StatusBadge status={useCase.status} />
      </div>

      <p className="mt-2 text-sm break-words whitespace-pre-line text-slate-600">{useCase.description}</p>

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

      {useCase.manager_comment && (
        <div
          className={`mt-4 rounded-lg border px-3 py-2 text-sm ${COMMENT_STYLES[useCase.status] ?? 'border-slate-200 bg-slate-50'}`}
        >
          <p className="font-medium text-slate-900">Manager comment</p>
          <p className="mt-0.5 break-words whitespace-pre-line text-slate-700">{useCase.manager_comment}</p>
        </div>
      )}

      <div className="mt-auto flex flex-wrap items-center justify-between gap-3 pt-4">
        <p className="text-xs text-slate-500">
          Submitted {formatDate(useCase.created_at)}
          {useCase.reviewed_at && ` · Reviewed ${formatDate(useCase.reviewed_at)}`}
        </p>
        {isPending && (
          <div className="flex gap-2">
            <Link
              to={`/use-cases/${useCase.id}/edit`}
              className="rounded-lg px-3 py-1.5 text-sm font-semibold text-indigo-600 hover:bg-indigo-50 focus-visible:outline-2 focus-visible:outline-indigo-600"
            >
              Edit
            </Link>
            <button
              type="button"
              onClick={() => onDelete(useCase)}
              className="rounded-lg px-3 py-1.5 text-sm font-semibold text-red-600 hover:bg-red-50 focus-visible:outline-2 focus-visible:outline-red-600"
            >
              Delete
            </button>
          </div>
        )}
      </div>
    </article>
  )
}
