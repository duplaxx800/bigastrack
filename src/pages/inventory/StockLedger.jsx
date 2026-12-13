import { useMemo, useState } from 'react'
import Alert from '../../components/common/Alert'
import { StatusBadge } from '../../components/common/Badge'
import Card from '../../components/common/Card'
import DataTable from '../../components/common/DataTable'
import { inputClass } from '../../components/common/fieldStyles'
import LinkButton from '../../components/common/LinkButton'
import PageHeader from '../../components/common/PageHeader'
import SearchInput from '../../components/common/SearchInput'
import StatCard from '../../components/common/StatCard'
import { Plus } from '../../components/common/icons'
import { can } from '../../constants/roles'
import { MOVEMENT_TYPES } from '../../constants/status'
import { useAuth } from '../../hooks/useAuth'
import useAppData from '../../hooks/useAppData'
import useDailySeries from '../../hooks/useDailySeries'
import useViewDate from '../../hooks/useViewDate'
import { useLiveQuery } from '../../hooks/useFirestore'
import { ledgerQuery } from '../../services/firestore/stock'
import { addDays, formatDate } from '../../utils/dates'
import { formatNumber, formatSigned } from '../../utils/format'

const sumOf = (rows, key) => rows.reduce((total, row) => total + row[key], 0)

export default function StockLedger() {
  const { profile } = useAuth()
  const { stock, settings } = useAppData()
  const { data, loading, error } = useLiveQuery(ledgerQuery)
  const { viewDate } = useViewDate()
  const series = useDailySeries(addDays(viewDate, -29))
  const [type, setType] = useState('all')
  const [search, setSearch] = useState('')

  const rows = useMemo(() => {
    const term = search.trim().toLowerCase()
    return data.filter((row) => {
      if (type !== 'all' && row.type !== type) return false
      if (!term) return true
      return [row.refNo, row.areaName, row.reason, row.note, row.createdByName].some((v) => v?.toLowerCase().includes(term))
    })
  }, [data, type, search])

  const last30 = series.data?.rows ?? []
  const capacityUsed = stock && settings.capacity > 0 ? Math.round((stock.onHand / settings.capacity) * 100) : 0

  return (
    <>
      <PageHeader
        title="Stock ledger"
        description="All rice movements. Entries are final; fix mistakes with an adjustment."
        actions={
          can(profile.role, 'manageInventory') && (
            <LinkButton to="/inventory/record" variant="primary" icon={Plus}>
              Record movement
            </LinkButton>
          )
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard tone="deep" label="Stock on hand" value={formatNumber(stock?.onHand ?? 0)} unit="sacks" hint={`${capacityUsed}% of ${formatNumber(settings.capacity)}-sack capacity`} />
        <StatCard tone="mid" label="Received, last 30 days" value={series.data ? formatNumber(sumOf(last30, 'delivered')) : '—'} unit="sacks" />
        <StatCard tone="soft" label="Distributed, last 30 days" value={series.data ? formatNumber(sumOf(last30, 'distributed')) : '—'} unit="sacks" />
        <StatCard
          tone="pale"
          label="Spoilage and allocations, last 30 days"
          value={series.data ? formatNumber(sumOf(last30, 'spoilage') + sumOf(last30, 'allocated')) : '—'}
          unit="sacks"
          hint={series.data ? `${formatNumber(sumOf(last30, 'spoilage'))} spoiled, ${formatNumber(sumOf(last30, 'allocated'))} allocated elsewhere` : undefined}
        />
      </div>

      {error && (
        <Alert tone="danger" title="The ledger could not be loaded" className="mt-6">
          {error.message}
        </Alert>
      )}

      <Card className="mt-6" padded={false} title="Movements" description="Most recent 300 entries">
        <div className="flex flex-wrap gap-3 border-b border-slate-200 p-4">
          <SearchInput value={search} onChange={setSearch} placeholder="Search reference, area or note" className="w-full sm:w-72" />
          <select value={type} onChange={(event) => setType(event.target.value)} aria-label="Filter by type" className={`${inputClass()} w-full sm:w-52`}>
            <option value="all">All types</option>
            {Object.entries(MOVEMENT_TYPES).map(([value, entry]) => (
              <option key={value} value={value}>
                {entry.label}
              </option>
            ))}
          </select>
        </div>
        <DataTable
          rowKey="id"
          rows={rows}
          loading={loading}
          pageSize={15}
          emptyTitle={data.length === 0 ? 'No stock movements yet' : 'No movements match the filters'}
          emptyDescription={data.length === 0 ? 'Record the beginning inventory in Settings first.' : 'Try a different search or type.'}
          columns={[
            { key: 'date', header: 'Date', render: (r) => formatDate(r.date) },
            { key: 'type', header: 'Type', render: (r) => <StatusBadge map={MOVEMENT_TYPES} value={r.type} /> },
            { key: 'refNo', header: 'Reference', render: (r) => r.refNo || '—' },
            { key: 'detail', header: 'Details', render: (r) => r.areaName || r.reason || r.note || '—' },
            {
              key: 'delta',
              header: 'Change',
              align: 'right',
              render: (r) => <span className={r.delta < 0 ? 'text-slate-700' : 'font-medium text-brand-700'}>{formatSigned(r.delta)}</span>,
            },
            { key: 'balanceAfter', header: 'Balance', align: 'right', render: (r) => formatNumber(r.balanceAfter) },
            { key: 'createdByName', header: 'Recorded by' },
          ]}
        />
      </Card>
    </>
  )
}
