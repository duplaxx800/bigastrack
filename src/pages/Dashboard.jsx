import { useNavigate } from 'react-router-dom'
import Alert from '../components/common/Alert'
import Badge, { DueStatusBadge, StatusBadge } from '../components/common/Badge'
import Card from '../components/common/Card'
import DataTable from '../components/common/DataTable'
import LinkButton from '../components/common/LinkButton'
import PageHeader from '../components/common/PageHeader'
import ProgressBar from '../components/common/ProgressBar'
import { PageLoader } from '../components/common/Spinner'
import StatCard from '../components/common/StatCard'
import { ClipboardList, PackageCheck, MapPin } from '../components/common/icons'
import StockTrendChart from '../components/charts/StockTrendChart'
import RecommendationList from '../components/dss/RecommendationList'
import { can } from '../constants/roles'
import { DISTRIBUTION_STATUS, MOVEMENT_TYPES, OPEN_DISTRIBUTION_STATUSES, STOCK_STATUS } from '../constants/status'
import { useAuth } from '../hooks/useAuth'
import useAnalysis from '../hooks/useAnalysis'
import useAppData from '../hooks/useAppData'
import { useLiveQuery } from '../hooks/useFirestore'
import { latestMovementsQuery } from '../services/firestore/stock'
import { formatDate, formatShortDate } from '../utils/dates'
import { formatNumber, formatPercent, formatSigned } from '../utils/format'

export default function Dashboard() {
  const navigate = useNavigate()
  const { profile } = useAuth()
  const { settings } = useAppData()
  const { analysis, rows, loading, error } = useAnalysis()
  const recent = useLiveQuery(latestMovementsQuery)

  const actions = (
    <>
      {can(profile.role, 'manageInventory') && (
        <LinkButton to="/inventory/receiving/new" icon={PackageCheck}>
          Receive delivery
        </LinkButton>
      )}
      {can(profile.role, 'manageSupply') && (
        <LinkButton to="/supply/new" icon={ClipboardList}>
          New restock request
        </LinkButton>
      )}
      {can(profile.role, 'manageDistribution') && (
        <LinkButton to="/distribution/new" icon={MapPin}>
          Schedule distribution
        </LinkButton>
      )}
    </>
  )

  if (error) {
    return (
      <>
        <PageHeader title="Dashboard" />
        <Alert tone="danger" title="The dashboard could not be loaded">
          {error.message}
        </Alert>
      </>
    )
  }
  if (loading || !analysis) return <PageLoader />

  const { demand, cover, inbound, status } = analysis
  const critical = analysis.recommendations.find((r) => r.severity === 'critical')
  const upcoming = analysis.upcoming.slice(0, 6)
  const kg = analysis.onHand * settings.sackWeightKg

  return (
    <>
      <PageHeader title="Dashboard" description={`Status as of ${formatDate(analysis.asOf)}`} actions={actions} />

      {critical && (
        <Alert tone="danger" title={critical.title} className="mb-6" action={critical.action && <LinkButton to={critical.action.to} state={critical.action.state} size="sm">{critical.action.label}</LinkButton>}>
          {critical.detail}
        </Alert>
      )}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Stock on hand"
          tone="deep"
          value={formatNumber(analysis.onHand)}
          unit="sacks"
          badge={<StatusBadge map={STOCK_STATUS} value={status} />}
          hint={`${formatPercent(analysis.capacityRatio, 0)} of ${formatNumber(analysis.capacity)}-sack capacity, about ${formatNumber(kg)} kg`}
        >
          <ProgressBar value={analysis.capacityRatio} tone={status === 'critical' ? 'danger' : status === 'low' ? 'warning' : 'brand'} label="Warehouse capacity used" />
        </StatCard>

        <StatCard
          label="Days of stock"
          tone="mid"
          value={cover.days !== null ? formatNumber(Math.floor(cover.days)) : '—'}
          unit={cover.days !== null ? 'days' : undefined}
          hint={cover.stockoutDate ? `Runs out around ${formatDate(cover.stockoutDate)}` : 'Needs a few days of records'}
        />

        <StatCard
          label="Forecast daily demand"
          tone="soft"
          value={demand.perDay !== null ? formatNumber(demand.perDay) : '—'}
          unit={demand.perDay !== null ? 'sacks/day' : undefined}
          hint={
            demand.trend === null
              ? 'Based on recent distributions'
              : Math.abs(demand.trend) < 0.05
                ? 'Steady compared with the previous week'
                : `${demand.trend > 0 ? 'Up' : 'Down'} ${formatPercent(Math.abs(demand.trend), 0)} on the previous week`
          }
        />

        <StatCard
          label="Deliveries on the way"
          tone="pale"
          value={formatNumber(inbound.qty)}
          unit="sacks"
          hint={
            inbound.requests.length > 0
              ? `${inbound.requests.length} approved or scheduled ${inbound.requests.length === 1 ? 'request' : 'requests'}${inbound.overdue.length ? `, ${inbound.overdue.length} overdue` : ''}`
              : 'No approved restock requests'
          }
        />
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-3 xl:items-start">
        <Card
          title="Stock and distribution, last 30 days"
          description="Daily closing stock vs. rice distributed"
          className="xl:col-span-2"
        >
          <StockTrendChart rows={rows} reorderPoint={analysis.levels.reorderPoint} capacity={analysis.capacity} />
        </Card>

        <Card
          title="Recommendations"
          description="Based on the records on file"
          actions={
            <LinkButton to="/decision-support" size="sm">
              Open decision support
            </LinkButton>
          }
        >
          <RecommendationList items={analysis.recommendations} limit={3} />
        </Card>
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-2">
        <Card
          title="Open distribution schedules"
          description="Checked against stock and incoming"
          padded={false}
          actions={
            <LinkButton to="/distribution" size="sm">
              View all
            </LinkButton>
          }
        >
          <DataTable
            rowKey="id"
            pageSize={6}
            rows={upcoming}
            onRowClick={(row) => navigate(`/distribution/${row.id}`)}
            emptyTitle="No open schedules"
            emptyDescription="Shown until completed."
            columns={[
              { key: 'date', header: 'Date', render: (r) => formatShortDate(r.date) },
              { key: 'areaName', header: 'Area' },
              { key: 'allocatedQty', header: 'Allocated', align: 'right', render: (r) => formatNumber(r.allocatedQty) },
              { key: 'status', header: 'Status', render: (r) => <DueStatusBadge map={DISTRIBUTION_STATUS} value={r.status} dueDate={r.date} dueStatuses={OPEN_DISTRIBUTION_STATUSES} /> },
              {
                key: 'check',
                header: 'Stock check',
                render: (r) => (r.shortBy > 0 ? <Badge tone="warning">Short by {formatNumber(r.shortBy)}</Badge> : <Badge tone="success">Covered</Badge>),
              },
            ]}
          />
        </Card>

        <Card
          title="Recent stock activity"
          padded={false}
          actions={
            <LinkButton to="/inventory" size="sm">
              Open ledger
            </LinkButton>
          }
        >
          <DataTable
            rowKey="id"
            pageSize={8}
            rows={recent.data}
            loading={recent.loading}
            emptyTitle="No stock activity yet"
            emptyDescription="Deliveries, distributions and spoilage are listed here."
            columns={[
              { key: 'date', header: 'Date', render: (r) => formatShortDate(r.date) },
              { key: 'type', header: 'Type', render: (r) => <StatusBadge map={MOVEMENT_TYPES} value={r.type} /> },
              { key: 'detail', header: 'Details', render: (r) => r.areaName || r.reason || r.note || r.refNo || '—' },
              {
                key: 'delta',
                header: 'Change',
                align: 'right',
                render: (r) => <span className={r.delta < 0 ? 'text-slate-700' : 'font-medium text-brand-700'}>{formatSigned(r.delta)}</span>,
              },
            ]}
          />
        </Card>
      </div>
    </>
  )
}
