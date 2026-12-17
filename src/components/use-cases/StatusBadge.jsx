import { STATUSES } from '../../utils/constants'
import { Badge } from '../ui/Badge'

const COLORS = {
  [STATUSES.PENDING]: 'amber',
  [STATUSES.APPROVED]: 'green',
  [STATUSES.REJECTED]: 'red',
}

export function StatusBadge({ status }) {
  return <Badge color={COLORS[status] ?? 'slate'}>{status}</Badge>
}
