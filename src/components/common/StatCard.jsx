const TONES = {
  neutral: { card: 'border-slate-200 bg-white', bar: 'bg-slate-300', label: 'text-slate-500' },
  brand: { card: 'border-emerald-200 bg-emerald-50', bar: 'bg-emerald-600', label: 'text-emerald-800' },
  sky: { card: 'border-sky-200 bg-sky-50', bar: 'bg-sky-600', label: 'text-sky-800' },
  violet: { card: 'border-violet-200 bg-violet-50', bar: 'bg-violet-600', label: 'text-violet-800' },
  amber: { card: 'border-amber-200 bg-amber-50', bar: 'bg-amber-500', label: 'text-amber-800' },
}

export default function StatCard({ label, value, unit, hint, badge, tone = 'neutral', children }) {
  const t = TONES[tone] || TONES.neutral
  return (
    <div className={`relative overflow-hidden rounded-lg border p-5 pl-6 ${t.card}`}>
      <span className={`absolute inset-y-0 left-0 w-1.5 ${t.bar}`} aria-hidden="true" />
      <div className="flex items-start justify-between gap-2">
        <p className={`text-sm font-medium ${t.label}`}>{label}</p>
        {badge}
      </div>
      <p className="mt-2 flex items-baseline gap-1.5">
        <span className="text-2xl font-semibold tabular-nums text-slate-900">{value}</span>
        {unit && <span className="text-sm text-slate-600">{unit}</span>}
      </p>
      {children}
      {hint && <p className="mt-2 text-sm text-slate-600">{hint}</p>}
    </div>
  )
}
