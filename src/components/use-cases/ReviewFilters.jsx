import { AI_TOOLS, CATEGORIES } from '../../utils/constants'
import { Input } from '../ui/Input'
import { Select } from '../ui/Select'

const toOptions = (items) => items.map((item) => ({ value: item, label: item }))

// Search by title + AI tool and category filters. Status is a separate StatusFilter.
// filters: { search, aiTool, category }
export function ReviewFilters({ filters, onChange }) {
  const update = (field) => (event) => onChange({ ...filters, [field]: event.target.value })

  return (
    <div className="grid gap-4 sm:grid-cols-3">
      <Input
        label="Search by title"
        type="search"
        placeholder="e.g. emails"
        value={filters.search}
        onChange={update('search')}
      />
      <Select
        label="AI tool"
        value={filters.aiTool}
        onChange={update('aiTool')}
        placeholder="All tools"
        options={toOptions(AI_TOOLS)}
      />
      <Select
        label="Category"
        value={filters.category}
        onChange={update('category')}
        placeholder="All categories"
        options={toOptions(CATEGORIES)}
      />
    </div>
  )
}
