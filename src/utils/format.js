const dateFormatter = new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'short', year: 'numeric' })
const hoursFormatter = new Intl.NumberFormat(undefined, { maximumFractionDigits: 2 })

export function formatDate(value) {
  return value ? dateFormatter.format(new Date(value)) : ''
}

// 2.5 -> "2.5 h"
export function formatHours(value) {
  return `${hoursFormatter.format(Number(value) || 0)} h`
}
