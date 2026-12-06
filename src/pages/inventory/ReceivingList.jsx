import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import Alert from '../../components/common/Alert'
import Badge, { StatusBadge } from '../../components/common/Badge'
import Card from '../../components/common/Card'
import DataTable from '../../components/common/DataTable'
import { inputClass } from '../../components/common/fieldStyles'
import LinkButton from '../../components/common/LinkButton'
import PageHeader from '../../components/common/PageHeader'
import SearchInput from '../../components/common/SearchInput'
import { PackageCheck } from '../../components/common/icons'
import { can } from '../../constants/roles'
import { DELIVERY_STATUS, REQUEST_STATUS } from '../../constants/status'
import { useAuth } from '../../hooks/useAuth'
import { useLiveQuery } from '../../hooks/useFirestore'
import { recentDeliveriesQuery } from '../../services/firestore/receiving'
import { openRequestsQuery } from '../../services/firestore/supply'
import { formatDate, today } from '../../utils/dates'
import { formatNumber } from '../../utils/format'

export default function ReceivingList() {
  const navigate = useNavigate()
  const { profile } = useAuth()
  const requests = useLiveQuery(openRequestsQuery)
  const deliveries = useLiveQuery(recentDeliveriesQuery)
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('all')

  const canReceive = can(profile.role, 'manageInventory')
  const expected = useMemo(
    () =>
      requests.data
        .filter((r) => ['approved', 'scheduled'].includes(r.status))
        .sort((a, b) => (a.scheduledDate || '9999').localeCompare(b.scheduledDate || '9999')),
    [requests.data],
  )
  const held = deliveries.data.filter((d) => d.status === 'discrepancy')

  const rows = useMemo(() => {
    const term = search.trim().toLowerCase()
    return deliveries.data.filter((row) => {
      if (status !== 'all' && row.status !== status) return false
      if (!term) return true
      return [row.refNo, row.requestRefNo, row.receiptNo, row.notes].some((v) => v?.toLowerCase().includes(term))
    })
  }, [deliveries.data, search, status])

  return (
    <>
      <PageHeader
        title="Receiving"
        description="Check, count and accept rice deliveries from NFA."
        actions={
          canReceive && (
            <LinkButton to="/inventory/receiving/new" variant="primary" icon={PackageCheck}>
              Receive delivery
            </LinkButton>
          )
        }
      />

      {held.length > 0 && (
        <Alert tone="warning" title={`${held.length} ${held.length === 1 ? 'delivery is' : 'deliveries are'} on hold`} className="mb-6">
          Held deliveries are not part of the stock yet. Open each one to accept an agreed quantity or reject it.
        </Alert>
      )}

      <Card title="Expected deliveries" description="Approved or scheduled restock requests" padded={false} className="mb-6">
        <DataTable
          rowKey="id"
          rows={expected}
          loading={requests.loading}
          pageSize={5}
          onRowClick={(row) => navigate(`/supply/${row.id}`)}
          emptyTitle="No deliveries expected"
          emptyDescription="Deliveries appear here once NFA approves a restock request."
          columns={[
            { key: 'refNo', header: 'Request', className: 'font-medium text-slate-900' },
            { key: 'qty', header: 'Quantity', align: 'right', render: (r) => formatNumber(r.approvedQty ?? r.requestedQty) },
            {
              key: 'scheduledDate',
              header: 'Delivery date',
              render: (r) =>
                r.scheduledDate ? (
                  <span className="inline-flex items-center gap-2">
                    {formatDate(r.scheduledDate)}
                    {r.scheduledDate < today() && <Badge tone="warning">Overdue</Badge>}
                  </span>
                ) : (
                  'Not scheduled'
                ),
            },
            { key: 'status', header: 'Status', render: (r) => <StatusBadge map={REQUEST_STATUS} value={r.status} /> },
            {
              key: 'action',
              header: '',
              align: 'right',
              render: (r) =>
                canReceive && (
                  <span onClick={(event) => event.stopPropagation()}>
                    <LinkButton to={`/inventory/receiving/new?requestId=${r.id}`} size="sm">
                      Receive
                    </LinkButton>
                  </span>
                ),
            },
          ]}
        />
      </Card>

      <Card title="Receiving reports" padded={false}>
        <div className="flex flex-wrap gap-3 border-b border-slate-200 p-4">
          <SearchInput value={search} onChange={setSearch} placeholder="Search report, request or receipt" className="w-full sm:w-72" />
          <select value={status} onChange={(event) => setStatus(event.target.value)} aria-label="Filter by status" className={`${inputClass()} w-full sm:w-52`}>
            <option value="all">All statuses</option>
            {Object.entries(DELIVERY_STATUS).map(([value, entry]) => (
              <option key={value} value={value}>
                {entry.label}
              </option>
            ))}
          </select>
        </div>
        <DataTable
          rowKey="id"
          rows={rows}
          loading={deliveries.loading}
          onRowClick={(row) => navigate(`/inventory/receiving/${row.id}`)}
          emptyTitle={deliveries.data.length === 0 ? 'No deliveries received yet' : 'No reports match the filters'}
          emptyDescription={deliveries.data.length === 0 ? 'A receiving report is created each time a delivery is checked in.' : 'Try a different search or status.'}
          columns={[
            { key: 'refNo', header: 'Receiving no.', className: 'font-medium text-slate-900' },
            { key: 'deliveryDate', header: 'Date', render: (r) => formatDate(r.deliveryDate) },
            { key: 'requestRefNo', header: 'Request', render: (r) => r.requestRefNo || 'Unplanned' },
            { key: 'expectedQty', header: 'Expected', align: 'right', render: (r) => formatNumber(r.expectedQty) },
            { key: 'countedQty', header: 'Counted', align: 'right', render: (r) => formatNumber(r.countedQty) },
            { key: 'acceptedQty', header: 'Accepted', align: 'right', render: (r) => (r.acceptedQty ? formatNumber(r.acceptedQty) : '—') },
            { key: 'status', header: 'Status', render: (r) => <StatusBadge map={DELIVERY_STATUS} value={r.status} /> },
          ]}
        />
      </Card>
    </>
  )
}
