const CARD = 'border-[#CFE0D6] bg-[#F1F6F3]'
const TONES = {
  neutral: { card: 'border-slate-200 bg-white', bar: 'bg-slate-300', label: 'text-slate-500' },
  deep: { card: CARD, bar: 'bg-[#047857]', label: 'text-[#065F46]' },
  mid: { card: CARD, bar: 'bg-[#34A07A]', label: 'text-[#065F46]' },
  soft: { card: CARD, bar: 'bg-[#6BBF9F]', label: 'text-[#065F46]' },
  pale: { card: CARD, bar: 'bg-[#A9D8C4]', label: 'text-[#065F46]' },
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
