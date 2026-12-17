import { STATUSES } from '../../utils/constants'

const OPTIONS = [
  { value: 'all', label: 'All' },
  { value: STATUSES.PENDING, label: 'Pending' },
  { value: STATUSES.APPROVED, label: 'Approved' },
  { value: STATUSES.REJECTED, label: 'Rejected' },
]

// Segmented control: All / Pending / Approved / Rejected, with counts.
// counts: { all, pending, approved, rejected }
export function StatusFilter({ value, onChange, counts }) {
  return (
    <div role="group" aria-label="Filter by status" className="flex flex-wrap gap-2">
      {OPTIONS.map((option) => {
        const active = value === option.value
        return (
          <button
            key={option.value}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(option.value)}
            className={`rounded-full px-3 py-1.5 text-sm font-medium transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 ${
              active
                ? 'bg-indigo-600 text-white'
                : 'bg-white text-slate-600 ring-1 ring-slate-300 ring-inset hover:bg-slate-50'
            }`}
          >
            {option.label}
            <span className={`ml-1.5 ${active ? 'text-indigo-100' : 'text-slate-400'}`}>
              {counts[option.value] ?? 0}
            </span>
          </button>
        )
      })}
    </div>
  )
}
