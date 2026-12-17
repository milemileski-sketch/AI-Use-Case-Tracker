import { useMemo } from 'react'
import { BarList } from '../components/analytics/BarList'
import { ChartPanel } from '../components/analytics/ChartPanel'
import { StatCard } from '../components/analytics/StatCard'
import { Alert } from '../components/ui/Alert'
import { Button } from '../components/ui/Button'
import { EmptyState } from '../components/ui/EmptyState'
import { Spinner } from '../components/ui/Spinner'
import { useAllUseCases } from '../hooks/useAllUseCases'
import { buildAnalytics } from '../utils/analytics'
import { STATUSES } from '../utils/constants'
import { formatHours } from '../utils/format'
import { usePageTitle } from '../hooks/usePageTitle'

// Status colors are reserved for status and always sit next to a text label.
const STATUS_BARS = {
  [STATUSES.PENDING]: 'bg-amber-500',
  [STATUSES.APPROVED]: 'bg-green-600',
  [STATUSES.REJECTED]: 'bg-red-500',
}

const NO_APPROVED = 'No approved use cases yet.'

const plural = (count, word) => `${count} ${word}${count === 1 ? '' : 's'}`

// Approved-hours groups -> BarList rows.
function toHourRows(groups) {
  return groups.map((group) => ({
    key: group.key ?? group.label,
    label: group.label,
    sublabel: group.department,
    value: group.hours,
    display: `${formatHours(group.hours)} / wk`,
    tooltip: `${group.label}: ${formatHours(group.hours)} per week from ${plural(group.count, 'approved use case')}`,
  }))
}


export default function AnalyticsPage() {
  usePageTitle('Analytics')
  const { useCases, loading, error, reload } = useAllUseCases()
  const analytics = useMemo(() => buildAnalytics(useCases), [useCases])
  const { totals } = analytics

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Analytics</h1>
        <p className="mt-1 text-slate-600">
          AI adoption and time saved across the company. Hours count approved use cases only.
        </p>
      </div>

      {loading ? (
        <div className="py-12">
          <Spinner label="Loading analytics…" />
        </div>
      ) : error ? (
        <Alert title="Could not load analytics">
          <p>{error}</p>
          <Button variant="secondary" className="mt-3" onClick={reload}>
            Try again
          </Button>
        </Alert>
      ) : useCases.length === 0 ? (
        <EmptyState
          title="No data yet"
          description="Analytics will appear once employees start submitting AI use cases."
        />
      ) : (
        <>
          <section aria-label="Totals" className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <StatCard
              label="Approved time saved"
              value={`${formatHours(totals.approvedHours)} / week`}
              hint={plural(totals.approvedUseCases, 'approved use case')}
            />
            <StatCard label="Use cases submitted" value={totals.useCases} hint="All statuses" />
            <StatCard label="Contributors" value={totals.contributors} hint="People who submitted" />
            <StatCard
              label="Approval rate"
              value={totals.approvalRate === null ? '–' : `${Math.round(totals.approvalRate * 100)}%`}
              hint="Of reviewed use cases"
            />
          </section>

          <div className="grid gap-6 lg:grid-cols-2">
            <ChartPanel title="Use cases by status" description="Number of use cases, all submissions">
              <BarList
                items={analytics.byStatus.map((row) => ({
                  key: row.status,
                  label: row.label,
                  value: row.count,
                  display: row.count,
                  tooltip: `${row.label}: ${plural(row.count, 'use case')}`,
                  barClass: STATUS_BARS[row.status],
                }))}
                trackClass="bg-slate-100"
              />
            </ChartPanel>

            <ChartPanel title="Top contributors" description="Approved hours saved per week">
              <BarList items={toHourRows(analytics.topContributors)} emptyMessage={NO_APPROVED} />
            </ChartPanel>

            <ChartPanel title="Time saved by AI tool" description="Approved hours saved per week">
              <BarList items={toHourRows(analytics.byTool)} emptyMessage={NO_APPROVED} />
            </ChartPanel>

            <ChartPanel title="Time saved by category" description="Approved hours saved per week">
              <BarList items={toHourRows(analytics.byCategory)} emptyMessage={NO_APPROVED} />
            </ChartPanel>

            <ChartPanel title="Time saved by department" description="Approved hours saved per week">
              <BarList items={toHourRows(analytics.byDepartment)} emptyMessage={NO_APPROVED} />
            </ChartPanel>
          </div>
        </>
      )}
    </div>
  )
}
