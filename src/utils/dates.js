const pad = (n) => String(n).padStart(2, '0')

export function toISODate(date = new Date()) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

export const today = () => toISODate()

export function parseISODate(value) {
  const [y, m, d] = value.split('-').map(Number)
  return new Date(y, m - 1, d)
}

export function addDays(value, days) {
  const date = parseISODate(value)
  date.setDate(date.getDate() + days)
  return toISODate(date)
}

// Whole days from a to b (negative when b is earlier).
export function diffDays(a, b) {
  return Math.round((parseISODate(b) - parseISODate(a)) / 86400000)
}

export function eachDay(from, to) {
  const days = []
  for (let day = from; day <= to; day = addDays(day, 1)) days.push(day)
  return days
}

export const monthKey = (value) => value.slice(0, 7)

export function startOfMonth(value = today()) {
  return `${monthKey(value)}-01`
}

export function endOfMonth(value = today()) {
  const date = parseISODate(startOfMonth(value))
  date.setMonth(date.getMonth() + 1)
  date.setDate(0)
  return toISODate(date)
}

const dateFormat = new Intl.DateTimeFormat('en-PH', { month: 'short', day: 'numeric', year: 'numeric' })
const shortFormat = new Intl.DateTimeFormat('en-PH', { month: 'short', day: 'numeric' })
const monthFormat = new Intl.DateTimeFormat('en-PH', { month: 'short', year: 'numeric' })
const timeFormat = new Intl.DateTimeFormat('en-PH', { hour: 'numeric', minute: '2-digit' })

export function formatDate(value) {
  return value ? dateFormat.format(parseISODate(value)) : '—'
}

export function formatShortDate(value) {
  return value ? shortFormat.format(parseISODate(value)) : '—'
}

export function monthLabel(key) {
  return monthFormat.format(parseISODate(`${key}-01`))
}

// Firestore Timestamp (or Date) to "Dec 6, 2026, 2:15 PM".
export function formatTimestamp(value) {
  const date = value?.toDate ? value.toDate() : value instanceof Date ? value : null
  if (!date) return '—'
  return `${dateFormat.format(date)}, ${timeFormat.format(date)}`
}

export function timestampToISODate(value) {
  const date = value?.toDate ? value.toDate() : value instanceof Date ? value : null
  return date ? toISODate(date) : ''
}
