import { STATUSES } from './constants'

const NO_DEPARTMENT = 'No department'

// Sum approved hours and count approved use cases per group, largest first.
// Returns [{ label, hours, count }].
function groupApproved(approved, getLabel) {
  const groups = new Map()
  for (const useCase of approved) {
    const label = getLabel(useCase)
    const group = groups.get(label) ?? { label, hours: 0, count: 0 }
    group.hours += Number(useCase.weekly_hours_saved)
    group.count += 1
    groups.set(label, group)
  }
  return [...groups.values()].sort((a, b) => b.hours - a.hours || a.label.localeCompare(b.label))
}

// All manager analytics from the list of use cases the manager can read.
// Hours always mean approved hours saved per week.
export function buildAnalytics(useCases, { topContributors = 5 } = {}) {
  const approved = useCases.filter((useCase) => useCase.status === STATUSES.APPROVED)
  const count = (status) => useCases.filter((useCase) => useCase.status === status).length
  const reviewed = count(STATUSES.APPROVED) + count(STATUSES.REJECTED)

  // Group people by id (names can repeat), then show their name and department.
  const contributors = groupApproved(approved, (useCase) => useCase.user_id).map((group) => {
    const person = approved.find((useCase) => useCase.user_id === group.label)?.submitter
    return {
      ...group,
      key: group.label,
      label: person?.full_name ?? 'Unknown user',
      department: person?.department?.name ?? NO_DEPARTMENT,
    }
  })

  return {
    totals: {
      useCases: useCases.length,
      contributors: new Set(useCases.map((useCase) => useCase.user_id)).size,
      approvedUseCases: approved.length,
      approvedHours: approved.reduce((sum, useCase) => sum + Number(useCase.weekly_hours_saved), 0),
      approvalRate: reviewed === 0 ? null : count(STATUSES.APPROVED) / reviewed,
    },
    byStatus: [
      { status: STATUSES.PENDING, label: 'Pending', count: count(STATUSES.PENDING) },
      { status: STATUSES.APPROVED, label: 'Approved', count: count(STATUSES.APPROVED) },
      { status: STATUSES.REJECTED, label: 'Rejected', count: count(STATUSES.REJECTED) },
    ],
    byTool: groupApproved(approved, (useCase) => useCase.ai_tool),
    byCategory: groupApproved(approved, (useCase) => useCase.category),
    byDepartment: groupApproved(approved, (useCase) => useCase.submitter?.department?.name ?? NO_DEPARTMENT),
    topContributors: contributors.slice(0, topContributors),
  }
}
