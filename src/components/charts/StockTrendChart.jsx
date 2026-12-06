import { Bar, CartesianGrid, ComposedChart, Legend, Line, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { formatShortDate } from '../../utils/dates'
import { formatNumber } from '../../utils/format'
import { axisProps, CHART_COLORS } from './chartTheme'

// Daily closing stock (line) and rice distributed (bars) for the last 30 days.
export default function StockTrendChart({ rows, reorderPoint, capacity }) {
  const data = rows.slice(-30).map((row) => ({
    label: formatShortDate(row.date),
    stock: row.closing,
    distributed: row.distributed,
  }))

  return (
    <div className="h-72 w-full" role="img" aria-label="Chart of daily stock on hand and rice distributed over the last 30 days">
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
          <CartesianGrid stroke={CHART_COLORS.grid} vertical={false} />
          <XAxis dataKey="label" {...axisProps} interval="preserveStartEnd" minTickGap={28} />
          <YAxis yAxisId="stock" domain={[0, capacity]} width={48} tickFormatter={(v) => formatNumber(v)} {...axisProps} />
          <YAxis yAxisId="flow" orientation="right" width={40} tickFormatter={(v) => formatNumber(v)} {...axisProps} />
          <Tooltip formatter={(value, name) => [`${formatNumber(value)} sacks`, name]} />
          <Legend wrapperStyle={{ fontSize: 12 }} />
          <ReferenceLine
            yAxisId="stock"
            y={reorderPoint}
            stroke={CHART_COLORS.warning}
            strokeDasharray="4 4"
            label={{ value: 'Reorder point', position: 'insideTopLeft', fontSize: 11, fill: CHART_COLORS.warning }}
          />
          <Bar yAxisId="flow" dataKey="distributed" name="Distributed" fill={CHART_COLORS.bar} barSize={8} radius={[2, 2, 0, 0]} />
          <Line yAxisId="stock" dataKey="stock" name="Stock on hand" stroke={CHART_COLORS.brand} strokeWidth={2} dot={false} type="monotone" />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  )
}
