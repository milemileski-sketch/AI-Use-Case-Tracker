// Ranked horizontal bars: one row per item, name and figure on top, bar below.
// One hue on a lighter track of the same hue; text stays in text colors.
// items: [{ key, label, sublabel?, value, display, tooltip?, barClass? }]
// trackClass: background behind each bar (use a neutral one for status colors).
export function BarList({ items, emptyMessage = 'No data yet.', trackClass = 'bg-indigo-50' }) {
  if (items.length === 0) return <p className="py-6 text-center text-sm text-slate-500">{emptyMessage}</p>

  const max = Math.max(...items.map((item) => item.value), 0)

  return (
    <ul className="space-y-3">
      {items.map((item) => {
        const percent = max > 0 ? (item.value / max) * 100 : 0
        return (
          <li key={item.key ?? item.label} title={item.tooltip} className="group rounded-md">
            <div className="flex items-baseline justify-between gap-3 text-sm">
              <span className="min-w-0 truncate text-slate-700">
                {item.label}
                {item.sublabel && <span className="ml-1.5 text-xs text-slate-500">{item.sublabel}</span>}
              </span>
              <span className="shrink-0 font-semibold text-slate-900 tabular-nums">{item.display}</span>
            </div>
            <div className={`mt-1.5 h-2 rounded-full ${trackClass}`} aria-hidden="true">
              <div
                className={`h-2 rounded-full transition-[width] group-hover:opacity-80 ${item.barClass ?? 'bg-indigo-500'}`}
                style={{ width: `${percent}%`, minWidth: item.value > 0 ? '4px' : 0 }}
              />
            </div>
          </li>
        )
      })}
    </ul>
  )
}
