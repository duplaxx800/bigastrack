export default function StatCard({ label, value, unit, hint, badge, children }) {
  return (
    <div className="rounded-lg border border-slate-200 bg-white p-5">
      <div className="flex items-start justify-between gap-2">
        <p className="text-sm text-slate-500">{label}</p>
        {badge}
      </div>
      <p className="mt-2 flex items-baseline gap-1.5">
        <span className="text-2xl font-semibold tabular-nums text-slate-900">{value}</span>
        {unit && <span className="text-sm text-slate-500">{unit}</span>}
      </p>
      {children}
      {hint && <p className="mt-2 text-sm text-slate-500">{hint}</p>}
    </div>
  )
}
