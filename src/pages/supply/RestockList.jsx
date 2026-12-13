import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import Alert from '../../components/common/Alert'
import { DueStatusBadge } from '../../components/common/Badge'
import Card from '../../components/common/Card'
import DataTable from '../../components/common/DataTable'
import { inputClass } from '../../components/common/fieldStyles'
import LinkButton from '../../components/common/LinkButton'
import PageHeader from '../../components/common/PageHeader'
import SearchInput from '../../components/common/SearchInput'
import { Plus } from '../../components/common/icons'
import { can } from '../../constants/roles'
import { REQUEST_STATUS } from '../../constants/status'
import { useAuth } from '../../hooks/useAuth'
import { useLiveQuery } from '../../hooks/useFirestore'
import { recentRequestsQuery } from '../../services/firestore/supply'
import { formatDate, timestampToISODate } from '../../utils/dates'
import { formatNumber } from '../../utils/format'

export default function RestockList() {
  const navigate = useNavigate()
  const { profile } = useAuth()
  const { data, loading, error } = useLiveQuery(recentRequestsQuery)
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('all')

  const rows = useMemo(() => {
    const term = search.trim().toLowerCase()
    return data.filter((row) => {
      if (status !== 'all' && row.status !== status) return false
      if (!term) return true
      return [row.refNo, row.nfaReference, row.reason, row.notes].some((value) => value?.toLowerCase().includes(term))
    })
  }, [data, search, status])

  const canCreate = can(profile.role, 'manageSupply')

  return (
    <>
      <PageHeader
        title="Restock requests"
        description="Requests to NFA, from draft to delivery."
        actions={
          canCreate && (
            <LinkButton to="/supply/new" variant="primary" icon={Plus}>
              New request
            </LinkButton>
          )
        }
      />

      {error && (
        <Alert tone="danger" title="Requests could not be loaded" className="mb-4">
          {error.message}
        </Alert>
      )}

      <Card padded={false}>
        <div className="flex flex-wrap gap-3 border-b border-slate-200 p-4">
          <SearchInput value={search} onChange={setSearch} placeholder="Search reference or notes" className="w-full sm:w-72" />
          <select value={status} onChange={(event) => setStatus(event.target.value)} aria-label="Filter by status" className={`${inputClass()} w-full sm:w-52`}>
            <option value="all">All statuses</option>
            {Object.entries(REQUEST_STATUS).map(([value, entry]) => (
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
          onRowClick={(row) => navigate(`/supply/${row.id}`)}
          emptyTitle={data.length === 0 ? 'No restock requests yet' : 'No requests match the filters'}
          emptyDescription={data.length === 0 ? 'Create one when stock nears the reorder point.' : 'Try a different search or status.'}
          emptyAction={data.length === 0 && canCreate ? <LinkButton to="/supply/new" variant="primary" icon={Plus}>New request</LinkButton> : undefined}
          columns={[
            { key: 'refNo', header: 'Reference', className: 'font-medium text-slate-900' },
            { key: 'createdAt', header: 'Created', render: (r) => formatDate(timestampToISODate(r.createdAt)) },
            { key: 'neededBy', header: 'Needed by', render: (r) => formatDate(r.neededBy) },
            { key: 'requestedQty', header: 'Requested', align: 'right', render: (r) => formatNumber(r.requestedQty) },
            { key: 'approvedQty', header: 'Approved', align: 'right', render: (r) => (r.approvedQty ? formatNumber(r.approvedQty) : '—') },
            { key: 'scheduledDate', header: 'Delivery date', render: (r) => formatDate(r.scheduledDate) },
            { key: 'status', header: 'Status', render: (r) => <DueStatusBadge map={REQUEST_STATUS} value={r.status} dueDate={r.scheduledDate} dueStatuses={['scheduled']} /> },
          ]}
        />
      </Card>
    </>
  )
}
