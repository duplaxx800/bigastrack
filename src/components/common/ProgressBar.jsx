const TONES = { brand: 'bg-brand-600', warning: 'bg-amber-500', danger: 'bg-red-500' }

export default function ProgressBar({ value, tone = 'brand', label }) {
  const percent = Math.min(Math.max(value, 0), 1) * 100
  return (
    <div
      className="mt-3 h-1.5 overflow-hidden rounded-full bg-slate-100"
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(percent)}
    >
      <div className={`h-full rounded-full ${TONES[tone]}`} style={{ width: `${percent}%` }} />
    </div>
  )
}
