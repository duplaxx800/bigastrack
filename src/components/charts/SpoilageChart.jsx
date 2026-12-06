import { Bar, BarChart, CartesianGrid, Cell, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { formatNumber } from '../../utils/format'
import { axisProps, CHART_COLORS } from './chartTheme'

// Spoilage as a share of the rice handled each month, against the allowed limit.
export default function SpoilageChart({ months, threshold }) {
  const data = months.map((m) => ({
    label: m.label,
    rate: Number((m.rate * 100).toFixed(2)),
    spoilage: m.spoilage,
  }))
  const limit = threshold * 100

  return (
    <div className="h-56 w-full" role="img" aria-label="Chart of monthly spoilage rate compared with the limit">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
          <CartesianGrid stroke={CHART_COLORS.grid} vertical={false} />
          <XAxis dataKey="label" {...axisProps} />
          <YAxis width={44} tickFormatter={(v) => `${v}%`} {...axisProps} />
          <Tooltip formatter={(value, _name, item) => [`${formatNumber(value, 2)}% (${formatNumber(item.payload.spoilage)} sacks)`, 'Spoilage rate']} />
          <ReferenceLine y={limit} stroke={CHART_COLORS.danger} strokeDasharray="4 4" label={{ value: 'Limit', position: 'insideTopRight', fontSize: 11, fill: CHART_COLORS.danger }} />
          <Bar dataKey="rate" radius={[3, 3, 0, 0]} maxBarSize={48}>
            {data.map((entry) => (
              <Cell key={entry.label} fill={entry.rate > limit ? CHART_COLORS.warning : CHART_COLORS.brand} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}
