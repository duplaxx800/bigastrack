import { Area, AreaChart, CartesianGrid, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { formatShortDate } from '../../utils/dates'
import { formatNumber } from '../../utils/format'
import { axisProps, CHART_COLORS } from './chartTheme'

// Projected stock for the next two weeks at the forecast demand rate,
// including deliveries that are already scheduled.
export default function ForecastChart({ projection, reorderPoint, capacity }) {
  const data = projection.map((point) => ({ label: formatShortDate(point.date), projected: point.projected }))

  return (
    <div className="h-72 w-full" role="img" aria-label="Chart of projected stock for the next 14 days">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
          <CartesianGrid stroke={CHART_COLORS.grid} vertical={false} />
          <XAxis dataKey="label" {...axisProps} interval="preserveStartEnd" minTickGap={24} />
          <YAxis domain={[0, capacity]} width={48} tickFormatter={(v) => formatNumber(v)} {...axisProps} />
          <Tooltip formatter={(value) => [`${formatNumber(value)} sacks`, 'Projected stock']} />
          <ReferenceLine
            y={reorderPoint}
            stroke={CHART_COLORS.warning}
            strokeDasharray="4 4"
            label={{ value: 'Reorder point', position: 'insideTopRight', fontSize: 11, fill: CHART_COLORS.warning }}
          />
          <Area dataKey="projected" stroke={CHART_COLORS.brand} strokeWidth={2} fill={CHART_COLORS.brandSoft} type="monotone" />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  )
}
