import { useState } from 'react'
import Alert from '../components/common/Alert'
import Badge, { StatusBadge } from '../components/common/Badge'
import Card from '../components/common/Card'
import DataTable from '../components/common/DataTable'
import LinkButton from '../components/common/LinkButton'
import { inputClass } from '../components/common/fieldStyles'
import PageHeader from '../components/common/PageHeader'
import { PageLoader } from '../components/common/Spinner'
import { Minus, TrendingDown, TrendingUp } from '../components/common/icons'
import ForecastChart from '../components/charts/ForecastChart'
import SpoilageChart from '../components/charts/SpoilageChart'
import RecommendationList from '../components/dss/RecommendationList'
import { can } from '../constants/roles'
import { STOCK_STATUS } from '../constants/status'
import { useAuth } from '../hooks/useAuth'
import useAnalysis from '../hooks/useAnalysis'
import useAppData from '../hooks/useAppData'
import { formatDate, today } from '../utils/dates'
import { formatNumber, formatPercent } from '../utils/format'

const CONFIDENCE = {
  none: { label: 'Not enough data', tone: 'neutral' },
  low: { label: 'Low confidence', tone: 'warning' },
  medium: { label: 'Medium confidence', tone: 'info' },
  high: { label: 'High confidence', tone: 'success' },
}

function Row({ label, value, note }) {
  return (
    <div className="flex items-baseline justify-between gap-4 py-2.5 text-sm">
      <dt className="text-slate-600">
        {label}
        {note && <span className="block text-xs text-slate-400">{note}</span>}
      </dt>
      <dd className="text-right font-medium tabular-nums text-slate-900">{value}</dd>
    </div>
  )
}

function Trend({ value }) {
  if (value === null) return <span className="text-slate-400">—</span>
  if (Math.abs(value) < 0.05) return <span className="inline-flex items-center gap-1 text-slate-500"><Minus className="h-3.5 w-3.5" aria-hidden="true" />Steady</span>
  const up = value > 0
  const Icon = up ? TrendingUp : TrendingDown
  return (
    <span className="inline-flex items-center gap-1 text-slate-700">
      <Icon className="h-3.5 w-3.5" aria-hidden="true" />
      {up ? '+' : '−'}
      {formatPercent(Math.abs(value), 0)}
    </span>
  )
}

export default function DecisionSupport() {
  const { profile } = useAuth()
  const { settings } = useAppData()
  const [asOf, setAsOf] = useState('')
  const { analysis: a, loading, error } = useAnalysis(asOf || null)

  if (error) {
    return (
      <>
        <PageHeader title="Decision support" />
        <Alert tone="danger" title="The analysis could not be loaded">
          {error.message}
        </Alert>
      </>
    )
  }
  if (loading || !a) return <PageLoader />

  const confidence = CONFIDENCE[a.confidence]
  const { levels, restock, demand, cover } = a

  return (
    <>
      <PageHeader
        title="Decision support"
        description="Forecasts and recommendations from your records."
        actions={
          <>
            <label className="flex items-center gap-2 text-sm text-slate-600">
              As of
              <input type="date" value={asOf || today()} max={today()} onChange={(e) => setAsOf(e.target.value === today() ? '' : e.target.value)} className={`${inputClass()} w-auto py-1`} />
            </label>
            <Badge tone={confidence.tone}>{confidence.label}</Badge>
            <span className="text-sm text-slate-500">{formatNumber(a.historyDays)} days of records</span>
          </>
        }
      />

      <div className="grid gap-6 xl:grid-cols-3">
        <Card title="Recommendations" className="xl:col-span-2">
          <RecommendationList items={a.recommendations} />
        </Card>

        <Card title="Restock advisor" description="How much to request from NFA">
          <dl className="divide-y divide-slate-100">
            <Row label="Forecast demand" value={demand.perDay !== null ? `${formatNumber(demand.perDay)} sacks/day` : '—'} />
            <Row label="Lead time plus cover" value={`${settings.leadTimeDays} + ${settings.coverageDays} days`} />
            <Row label="Safety stock" value={`${formatNumber(levels.safetyStock)} sacks`} note={`${settings.safetyDays} days of demand`} />
            <Row label="Target stock level" value={`${formatNumber(restock.targetLevel)} sacks`} note="Capped at warehouse capacity" />
            <Row label="On hand plus approved deliveries" value={`${formatNumber(restock.position)} sacks`} />
            <Row label="Room in the warehouse" value={`${formatNumber(restock.room)} sacks`} />
          </dl>
          <div className="mt-4 rounded-md bg-slate-50 p-4">
            <p className="text-sm text-slate-600">Suggested request</p>
            <p className="mt-1 text-2xl font-semibold tabular-nums text-slate-900">
              {formatNumber(restock.suggestedQty)} <span className="text-sm font-normal text-slate-500">sacks</span>
            </p>
            {restock.suggestedQty === 0 && <p className="mt-1 text-sm text-slate-500">Stock and approved deliveries already reach the target level.</p>}
            {restock.suggestedQty > 0 && can(profile.role, 'manageSupply') && (
              <LinkButton to="/supply/new" state={{ quantity: restock.suggestedQty }} variant="primary" className="mt-3">
                Prepare restock request
              </LinkButton>
            )}
          </div>
        </Card>
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-3">
        <Card title="Stock outlook, next 14 days" description="At forecast demand, with scheduled deliveries" className="xl:col-span-2">
          <ForecastChart projection={a.projection} reorderPoint={levels.reorderPoint} capacity={a.capacity} />
        </Card>

        <Card title="Stock position">
          <dl className="divide-y divide-slate-100">
            <Row label="Status" value={<StatusBadge map={STOCK_STATUS} value={a.status} />} />
            <Row label="On hand" value={`${formatNumber(a.onHand)} sacks`} />
            <Row label="Days of stock" value={cover.days !== null ? formatNumber(Math.floor(cover.days)) : '—'} />
            <Row label="Projected stockout" value={cover.stockoutDate ? formatDate(cover.stockoutDate) : '—'} />
            <Row
              label="Reorder point"
              value={`${formatNumber(levels.reorderPoint)} sacks`}
              note={`Set at ${formatNumber(levels.configuredReorderPoint)}${levels.recommendedReorderPoint !== null ? `, forecast suggests ${formatNumber(levels.recommendedReorderPoint)}` : ''}`}
            />
            <Row label="Approved deliveries" value={`${formatNumber(a.inbound.qty)} sacks`} />
          </dl>
        </Card>
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-3">
        <Card
          title="Demand by area, last 30 days"
          description={a.fillRate !== null ? `${formatPercent(a.fillRate, 0)} of allocation released` : 'Released vs. the previous 30 days'}
          padded={false}
          className="xl:col-span-2"
        >
          <DataTable
            rowKey="areaId"
            rows={a.areas}
            pageSize={10}
            emptyTitle="No distributions in the last 30 days"
            emptyDescription="Shown once distributions are recorded."
            columns={[
              { key: 'name', header: 'Area', sortable: true, className: 'font-medium text-slate-900' },
              { key: 'released', header: 'Released', align: 'right', sortable: true, render: (r) => formatNumber(r.released) },
              { key: 'share', header: 'Share', align: 'right', sortable: true, render: (r) => formatPercent(r.share, 0) },
              { key: 'trend', header: 'Vs previous 30 days', align: 'right', sortable: true, sortValue: (r) => r.trend ?? -Infinity, render: (r) => <Trend value={r.trend} /> },
              { key: 'trips', header: 'Trips', align: 'right', render: (r) => formatNumber(r.trips) },
              {
                key: 'fillRate',
                header: 'Released vs allocated',
                align: 'right',
                sortable: true,
                sortValue: (r) => r.fillRate ?? -1,
                render: (r) =>
                  r.fillRate === null ? '—' : r.fillRate < 0.9 && r.trips >= 2 ? <Badge tone="warning">{formatPercent(r.fillRate, 0)}</Badge> : formatPercent(r.fillRate, 0),
              },
            ]}
          />
        </Card>

        <Card title="Spoilage monitor" description={`Limit: ${formatPercent(a.spoilage.threshold)}`}>
          <div className="mb-4 grid grid-cols-2 gap-4 text-sm">
            <div>
              <p className="text-slate-500">Last 30 days</p>
              <p className={`text-lg font-semibold tabular-nums ${a.spoilage.recent.rate > a.spoilage.threshold ? 'text-amber-700' : 'text-slate-900'}`}>
                {formatPercent(a.spoilage.recent.rate, 2)}
              </p>
              <p className="text-slate-500">{formatNumber(a.spoilage.recent.spoilage)} sacks</p>
            </div>
            <div>
              <p className="text-slate-500">Previous 30 days</p>
              <p className="text-lg font-semibold tabular-nums text-slate-900">{formatPercent(a.spoilage.earlier.rate, 2)}</p>
              <p className="text-slate-500">{formatNumber(a.spoilage.earlier.spoilage)} sacks</p>
            </div>
          </div>
          {a.spoilage.months.length > 0 ? (
            <SpoilageChart months={a.spoilage.months} threshold={a.spoilage.threshold} />
          ) : (
            <p className="text-sm text-slate-500">Monthly rates appear once stock has been recorded.</p>
          )}
        </Card>
      </div>

      <Card title="How these figures are calculated" className="mt-6">
        <details className="text-sm text-slate-600">
          <summary className="cursor-pointer font-medium text-slate-800">Show the method</summary>
          <ul className="mt-3 list-disc space-y-1.5 pl-5">
            <li>Forecast demand is 60% of the last 7 days&apos; average plus 40% of the last 30 days&apos; average, in sacks per calendar day. It needs at least 3 days with recorded distributions.</li>
            <li>Safety stock is forecast demand multiplied by the safety days in Settings.</li>
            <li>The reorder point is the larger of the configured value and forecast demand times lead time plus safety stock, capped at warehouse capacity.</li>
            <li>The suggested request brings stock plus approved deliveries up to forecast demand times (lead time plus cover days) plus safety stock, never beyond the room left in the warehouse.</li>
            <li>The 14-day outlook subtracts forecast demand each day and adds deliveries that have a scheduled date.</li>
            <li>Spoilage rate is spoilage divided by the rice handled: stock at the start of the period plus deliveries received.</li>
            <li>Schedule checks compare each open distribution with current stock, plus deliveries due by that date, minus earlier allocations.</li>
          </ul>
          <p className="mt-3 text-slate-500">All figures come from the records entered in BigasTrack. They improve as more days are recorded.</p>
        </details>
      </Card>
    </>
  )
}
