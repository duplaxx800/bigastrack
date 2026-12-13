import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import Alert from '../../components/common/Alert'
import Badge, { DueStatusBadge } from '../../components/common/Badge'
import Card from '../../components/common/Card'
import DataTable from '../../components/common/DataTable'
import { inputClass } from '../../components/common/fieldStyles'
import LinkButton from '../../components/common/LinkButton'
import PageHeader from '../../components/common/PageHeader'
import SearchInput from '../../components/common/SearchInput'
import { Plus } from '../../components/common/icons'
import { can } from '../../constants/roles'
import { DISTRIBUTION_STATUS, OPEN_DISTRIBUTION_STATUSES } from '../../constants/status'
import { useAuth } from '../../hooks/useAuth'
import useAllocationCheck from '../../hooks/useAllocationCheck'
import useAppData from '../../hooks/useAppData'
import { useLiveQuery } from '../../hooks/useFirestore'
import { recentDistributionsQuery } from '../../services/firestore/distribution'
import { formatDate } from '../../utils/dates'
import { formatNumber } from '../../utils/format'

export default function DistributionList() {
  const navigate = useNavigate()
  const { profile } = useAuth()
  const { areas } = useAppData()
  const { data, loading, error } = useLiveQuery(recentDistributionsQuery)
  const { checks } = useAllocationCheck()
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('all')
  const [areaId, setAreaId] = useState('all')

  const shortage = useMemo(() => new Map(checks.map((c) => [c.id, c.shortBy])), [checks])

  const rows = useMemo(() => {
    const term = search.trim().toLowerCase()
    return data.filter((row) => {
      if (status !== 'all' && row.status !== status) return false
      if (areaId !== 'all' && row.areaId !== areaId) return false
      if (!term) return true
      return [row.refNo, row.areaName, row.notes].some((v) => v?.toLowerCase().includes(term))
    })
  }, [data, search, status, areaId])

  const canCreate = can(profile.role, 'manageDistribution')

  return (
    <>
      <PageHeader
        title="Distribution"
        description="Schedules, allocations and rice released per area."
        actions={
          canCreate && (
            <LinkButton to="/distribution/new" variant="primary" icon={Plus}>
              Schedule distribution
            </LinkButton>
          )
        }
      />

      {error && (
        <Alert tone="danger" title="Schedules could not be loaded" className="mb-4">
          {error.message}
        </Alert>
      )}

      <Card padded={false}>
        <div className="flex flex-wrap gap-3 border-b border-slate-200 p-4">
          <SearchInput value={search} onChange={setSearch} placeholder="Search reference or area" className="w-full sm:w-72" />
          <select value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Filter by status" className={`${inputClass()} w-full sm:w-48`}>
            <option value="all">All statuses</option>
            {Object.entries(DISTRIBUTION_STATUS).map(([value, entry]) => (
              <option key={value} value={value}>
                {entry.label}
              </option>
            ))}
          </select>
          <select value={areaId} onChange={(e) => setAreaId(e.target.value)} aria-label="Filter by area" className={`${inputClass()} w-full sm:w-52`}>
            <option value="all">All areas</option>
            {areas.map((area) => (
              <option key={area.id} value={area.id}>
                {area.name}
              </option>
            ))}
          </select>
        </div>
        <DataTable
          rowKey="id"
          rows={rows}
          loading={loading}
          onRowClick={(row) => navigate(`/distribution/${row.id}`)}
          emptyTitle={data.length === 0 ? 'No distributions scheduled yet' : 'No distributions match the filters'}
          emptyDescription={data.length === 0 ? 'Schedule one once stock and allocation are confirmed.' : 'Try a different search, status or area.'}
          emptyAction={data.length === 0 && canCreate ? <LinkButton to="/distribution/new" variant="primary" icon={Plus}>Schedule distribution</LinkButton> : undefined}
          columns={[
            { key: 'refNo', header: 'Reference', className: 'font-medium text-slate-900' },
            { key: 'date', header: 'Date', render: (r) => formatDate(r.date) },
            { key: 'areaName', header: 'Area' },
            { key: 'allocatedQty', header: 'Allocated', align: 'right', render: (r) => formatNumber(r.allocatedQty) },
            { key: 'releasedQty', header: 'Released', align: 'right', render: (r) => (r.releasedQty ? formatNumber(r.releasedQty) : '—') },
            { key: 'status', header: 'Status', render: (r) => <DueStatusBadge map={DISTRIBUTION_STATUS} value={r.status} dueDate={r.date} dueStatuses={OPEN_DISTRIBUTION_STATUSES} /> },
            {
              key: 'check',
              header: 'Stock check',
              render: (r) => (shortage.get(r.id) > 0 ? <Badge tone="warning">Short by {formatNumber(shortage.get(r.id))}</Badge> : r.status === 'completed' || r.status === 'cancelled' ? '—' : <Badge tone="success">Covered</Badge>),
            },
          ]}
        />
      </Card>
    </>
  )
}
