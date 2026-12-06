import { formatTimestamp } from '../../utils/dates'

// Status history, newest last. Entries come from the `history` array on a document.
export default function Timeline({ entries, statusMap }) {
  if (!entries?.length) return <p className="text-sm text-slate-500">No history recorded.</p>
  return (
    <ol className="space-y-4">
      {entries.map((entry, index) => (
        <li key={`${entry.status}-${index}`} className="relative pl-6">
          <span className="absolute left-0 top-1.5 h-2 w-2 rounded-full bg-brand-600" aria-hidden="true" />
          {index < entries.length - 1 && <span className="absolute left-[3px] top-4 h-[calc(100%+0.5rem)] w-px bg-slate-200" aria-hidden="true" />}
          <p className="text-sm font-medium text-slate-900">{statusMap[entry.status]?.label || entry.status}</p>
          <p className="text-sm text-slate-500">
            {formatTimestamp(entry.at)}
            {entry.byName ? `, ${entry.byName}` : ''}
          </p>
          {entry.note && <p className="mt-0.5 text-sm text-slate-600">{entry.note}</p>}
        </li>
      ))}
    </ol>
  )
}
