import { today } from '../../utils/dates'

const TONES = {
  neutral: 'bg-slate-100 text-slate-700 ring-slate-200',
  success: 'bg-brand-50 text-brand-800 ring-brand-200',
  info: 'bg-sky-50 text-sky-800 ring-sky-200',
  warning: 'bg-amber-50 text-amber-800 ring-amber-200',
  danger: 'bg-red-50 text-red-800 ring-red-200',
}

export default function Badge({ tone = 'neutral', children }) {
  return (
    <span className={`inline-flex items-center whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset ${TONES[tone]}`}>
      {children}
    </span>
  )
}

export function StatusBadge({ map, value }) {
  const entry = map[value] || { label: value || '—', tone: 'neutral' }
  return <Badge tone={entry.tone}>{entry.label}</Badge>
}

export function DueStatusBadge({ map, value, dueDate, dueStatuses }) {
  const late = Boolean(dueDate) && dueStatuses.includes(value) && dueDate < today()
  return (
    <span className="inline-flex flex-wrap items-center gap-1">
      <StatusBadge map={map} value={value} />
      {late && <Badge tone="danger">Overdue</Badge>}
    </span>
  )
}
