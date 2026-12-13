import { useCallback, useMemo, useState } from 'react'
import Alert from '../components/common/Alert'
import { StatusBadge } from '../components/common/Badge'
import Button from '../components/common/Button'
import Card from '../components/common/Card'
import DataTable from '../components/common/DataTable'
import Field from '../components/common/Field'
import { inputClass } from '../components/common/fieldStyles'
import PageHeader from '../components/common/PageHeader'
import SegmentedControl from '../components/common/SegmentedControl'
import { PageLoader } from '../components/common/Spinner'
import { CircleCheck, FileSpreadsheet, FileText } from '../components/common/icons'
import { DELIVERY_STATUS, DISTRIBUTION_STATUS } from '../constants/status'
import { useAuth } from '../hooks/useAuth'
import useDailySeries from '../hooks/useDailySeries'
import useViewDate from '../hooks/useViewDate'
import { useAsyncData } from '../hooks/useFirestore'
import useToast from '../hooks/useToast'
import { deliveriesInRangeQuery } from '../services/firestore/receiving'
import { distributionsInRangeQuery } from '../services/firestore/distribution'
import { fetchAll } from '../services/firestore/refs'
import { exportExcel } from '../services/export/excel'
import { exportPdf } from '../services/export/pdf'
import { areaTotals } from '../utils/dss'
import { addDays, endOfMonth, formatDate, startOfMonth, today } from '../utils/dates'
import { formatNumber, formatPercent, formatSigned } from '../utils/format'

const TABS = [
  { value: 'inventory', label: 'Inventory' },
  { value: 'distribution', label: 'Distribution' },
  { value: 'deliveries', label: 'Deliveries' },
]

const PRESETS = [
  { value: 'month', label: 'This month' },
  { value: 'last_month', label: 'Last month' },
  { value: '30', label: 'Last 30 days' },
  { value: 'custom', label: 'Custom range' },
]

function resolvePeriod(preset, custom, now) {
  if (preset === 'month') return { from: startOfMonth(now), to: now }
  if (preset === 'last_month') {
    const previous = addDays(startOfMonth(now), -1)
    return { from: startOfMonth(previous), to: endOfMonth(previous) }
  }
  if (preset === '30') return { from: addDays(now, -29), to: now }
  return custom
}

const sumOf = (rows, key) => rows.reduce((total, row) => total + (row[key] || 0), 0)

function ExportButtons({ disabled, onExcel, onPdf }) {
  const toast = useToast()
  const [busy, setBusy] = useState(null)

  const run = async (kind, task) => {
    setBusy(kind)
    try {
      await task()
    } catch (error) {
      console.error(error)
      toast.error('The file could not be created. Please try again.')
    } finally {
      setBusy(null)
    }
  }

  return (
    <div className="flex gap-2">
      <Button variant="secondary" icon={FileSpreadsheet} disabled={disabled} loading={busy === 'excel'} onClick={() => run('excel', onExcel)}>
        Excel
      </Button>
      <Button variant="secondary" icon={FileText} disabled={disabled} loading={busy === 'pdf'} onClick={() => run('pdf', onPdf)}>
        PDF
      </Button>
    </div>
  )
}

function InventoryReport({ from, to, periodLabel }) {
  const { profile } = useAuth()
  const { data, error, loading } = useDailySeries(from, today())

  const report = useMemo(() => {
    if (!data) return null
    const rows = data.rows.filter((r) => r.date <= to)
    const net = sumOf(rows, 'net')
    const beginning = data.beginning
    const ending = rows.length ? rows.at(-1).closing : beginning
    const handled = beginning + sumOf(rows, 'delivered') + sumOf(rows, 'opening')
    return {
      rows,
      beginning,
      ending,
      opening: sumOf(rows, 'opening'),
      delivered: sumOf(rows, 'delivered'),
      distributed: sumOf(rows, 'distributed'),
      allocated: sumOf(rows, 'allocated'),
      spoilage: sumOf(rows, 'spoilage'),
      adjustment: sumOf(rows, 'adjustment'),
      spoilageRate: handled > 0 ? sumOf(rows, 'spoilage') / handled : 0,
      reconciles: beginning + net === ending,
    }
  }, [data, to])

  if (error) return <Alert tone="danger">{error.message}</Alert>
  if (loading || !report) return <PageLoader />

  const lines = [
    { label: 'Beginning inventory', value: report.beginning, strong: true },
    ...(report.opening ? [{ label: 'Add: beginning inventory recorded in this period', value: report.opening }] : []),
    { label: 'Add: deliveries received', value: report.delivered },
    { label: 'Less: distributed to beneficiaries', value: -report.distributed },
    { label: 'Less: other allocations', value: -report.allocated },
    { label: 'Less: spoilage', value: -report.spoilage },
    { label: 'Stock adjustments (net)', value: report.adjustment },
    { label: 'Ending inventory', value: report.ending, strong: true },
  ]

  const summaryRows = lines.map((l) => ({ item: l.label, sacks: l.strong ? formatNumber(l.value) : formatSigned(l.value) }))
  const dailyRows = report.rows.map((r) => ({
    date: formatDate(r.date),
    delivered: formatNumber(r.delivered + r.opening),
    distributed: formatNumber(r.distributed),
    allocated: formatNumber(r.allocated),
    spoilage: formatNumber(r.spoilage),
    adjustment: formatSigned(r.adjustment),
    closing: formatNumber(r.closing),
  }))
  const dailyColumns = [
    { header: 'Date', key: 'date', width: 16 },
    { header: 'Received', key: 'delivered', numeric: true, align: 'right' },
    { header: 'Distributed', key: 'distributed', numeric: true, align: 'right' },
    { header: 'Other allocations', key: 'allocated', numeric: true, align: 'right' },
    { header: 'Spoilage', key: 'spoilage', numeric: true, align: 'right' },
    { header: 'Adjustments', key: 'adjustment', numeric: true, align: 'right' },
    { header: 'Closing balance', key: 'closing', numeric: true, align: 'right' },
  ]
  const summaryColumns = [
    { header: 'Item', key: 'item', width: 48 },
    { header: 'Sacks', key: 'sacks', numeric: true, align: 'right' },
  ]
  const fileName = `bigastrack-inventory-report_${from}_to_${to}`

  const exportAsExcel = () =>
    exportExcel({
      fileName,
      sheets: [
        { name: 'Summary', title: 'Inventory report', subtitle: periodLabel, columns: summaryColumns, rows: lines.map((l) => ({ item: l.label, sacks: l.value })) },
        {
          name: 'Daily movement',
          title: 'Daily inventory movement',
          subtitle: periodLabel,
          columns: dailyColumns,
          rows: report.rows.map((r) => ({
            date: r.date,
            delivered: r.delivered + r.opening,
            distributed: r.distributed,
            allocated: r.allocated,
            spoilage: r.spoilage,
            adjustment: r.adjustment,
            closing: r.closing,
          })),
        },
      ],
    })

  const exportAsPdf = () =>
    exportPdf({
      fileName,
      title: 'Inventory report',
      subtitle: periodLabel,
      generatedBy: profile.name,
      sections: [
        { heading: 'Summary', columns: summaryColumns, rows: summaryRows },
        { heading: 'Daily movement', columns: dailyColumns, rows: dailyRows },
      ],
    })

  return (
    <>
      <div className="mb-4 flex justify-end">
        <ExportButtons onExcel={exportAsExcel} onPdf={exportAsPdf} />
      </div>
      <div className="grid gap-6 xl:grid-cols-3">
        <Card title="Inventory summary" description={periodLabel}>
          <table className="w-full text-sm">
            <tbody className="divide-y divide-slate-200">
              {lines.map((line) => (
                <tr key={line.label} className={`odd:bg-white even:bg-slate-200 ${line.strong ? 'font-semibold text-slate-900' : 'text-slate-700'}`}>
                  <td className="px-3 py-2.5">{line.label}</td>
                  <td className="px-3 py-2.5 text-right tabular-nums">{line.strong ? formatNumber(line.value) : formatSigned(line.value)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-4 flex items-center gap-2 text-sm text-slate-500">
            {report.reconciles && <CircleCheck className="h-4 w-4 text-brand-600" aria-hidden="true" />}
            {report.reconciles ? 'Ending inventory matches the ledger.' : 'The summary does not match the ledger. Review the entries for this period.'}
          </p>
          <p className="mt-2 text-sm text-slate-500">Spoilage rate for the period: {formatPercent(report.spoilageRate, 2)}</p>
        </Card>

        <Card title="Daily movement" padded={false} className="xl:col-span-2">
          <DataTable
            rowKey="date"
            pageSize={15}
            rows={report.rows.map((r) => ({ ...r, receivedTotal: r.delivered + r.opening }))}
            emptyTitle="No days in this period"
            columns={[
              { key: 'date', header: 'Date', render: (r) => formatDate(r.date) },
              { key: 'receivedTotal', header: 'Received', align: 'right', render: (r) => formatNumber(r.receivedTotal) },
              { key: 'distributed', header: 'Distributed', align: 'right', render: (r) => formatNumber(r.distributed) },
              { key: 'allocated', header: 'Other allocations', align: 'right', render: (r) => formatNumber(r.allocated) },
              { key: 'spoilage', header: 'Spoilage', align: 'right', render: (r) => formatNumber(r.spoilage) },
              { key: 'adjustment', header: 'Adjustments', align: 'right', render: (r) => formatSigned(r.adjustment) },
              { key: 'closing', header: 'Closing balance', align: 'right', render: (r) => formatNumber(r.closing) },
            ]}
          />
        </Card>
      </div>
    </>
  )
}

function DistributionReport({ from, to, periodLabel }) {
  const { profile } = useAuth()
  const series = useDailySeries(from, today())
  const loadList = useCallback(() => fetchAll(distributionsInRangeQuery(from, to)), [from, to])
  const list = useAsyncData(loadList)

  const areas = useMemo(() => {
    if (!series.data) return null
    const totals = areaTotals(series.data.rows.filter((r) => r.date <= to))
    const released = Object.values(totals).reduce((t, a) => t + a.released, 0)
    return Object.entries(totals)
      .map(([areaId, a]) => ({ areaId, ...a, share: released > 0 ? a.released / released : 0, fillRate: a.allocated > 0 ? a.released / a.allocated : null }))
      .sort((a, b) => b.released - a.released)
  }, [series.data, to])

  if (series.error || list.error) return <Alert tone="danger">{(series.error || list.error).message}</Alert>
  if (!areas || !list.data) return <PageLoader />

  const totals = {
    trips: sumOf(areas, 'trips'),
    allocated: sumOf(areas, 'allocated'),
    released: sumOf(areas, 'released'),
  }
  const overall = totals.allocated > 0 ? totals.released / totals.allocated : null

  const areaColumns = [
    { header: 'Area', key: 'name', width: 28 },
    { header: 'Trips', key: 'trips', numeric: true, align: 'right' },
    { header: 'Allocated', key: 'allocated', numeric: true, align: 'right' },
    { header: 'Released', key: 'released', numeric: true, align: 'right' },
    { header: 'Released vs allocated', key: 'fill', align: 'right', width: 22 },
    { header: 'Share of total', key: 'share', align: 'right' },
  ]
  const listColumns = [
    { header: 'Reference', key: 'refNo' },
    { header: 'Date', key: 'date' },
    { header: 'Area', key: 'areaName', width: 24 },
    { header: 'Allocated', key: 'allocatedQty', numeric: true, align: 'right' },
    { header: 'Released', key: 'releasedQty', numeric: true, align: 'right' },
    { header: 'Status', key: 'status' },
  ]
  const areaRows = areas.map((a) => ({
    name: a.name,
    trips: formatNumber(a.trips),
    allocated: formatNumber(a.allocated),
    released: formatNumber(a.released),
    fill: formatPercent(a.fillRate, 0),
    share: formatPercent(a.share, 0),
  }))
  const areaTotalsRow = {
    name: 'Total',
    trips: formatNumber(totals.trips),
    allocated: formatNumber(totals.allocated),
    released: formatNumber(totals.released),
    fill: formatPercent(overall, 0),
    share: '100%',
  }
  const listRows = list.data.map((d) => ({
    refNo: d.refNo,
    date: formatDate(d.date),
    areaName: d.areaName,
    allocatedQty: formatNumber(d.allocatedQty),
    releasedQty: d.releasedQty ? formatNumber(d.releasedQty) : '—',
    status: DISTRIBUTION_STATUS[d.status]?.label || d.status,
  }))
  const fileName = `bigastrack-distribution-report_${from}_to_${to}`

  const exportAsExcel = () =>
    exportExcel({
      fileName,
      sheets: [
        {
          name: 'By area',
          title: 'Distribution by area',
          subtitle: periodLabel,
          columns: areaColumns,
          rows: areas.map((a) => ({ name: a.name, trips: a.trips, allocated: a.allocated, released: a.released, fill: formatPercent(a.fillRate, 0), share: formatPercent(a.share, 0) })),
          totals: { name: 'Total', trips: totals.trips, allocated: totals.allocated, released: totals.released, fill: formatPercent(overall, 0), share: '100%' },
        },
        { name: 'Schedules', title: 'Distribution schedules', subtitle: periodLabel, columns: listColumns, rows: list.data.map((d, i) => ({ ...listRows[i], allocatedQty: d.allocatedQty, releasedQty: d.releasedQty ?? '' })) },
      ],
    })

  const exportAsPdf = () =>
    exportPdf({
      fileName,
      title: 'Distribution report',
      subtitle: periodLabel,
      generatedBy: profile.name,
      sections: [
        { heading: 'By area', columns: areaColumns, rows: areaRows, totals: areaTotalsRow },
        { heading: 'Schedules in the period', columns: listColumns, rows: listRows },
      ],
    })

  return (
    <>
      <div className="mb-4 flex justify-end">
        <ExportButtons onExcel={exportAsExcel} onPdf={exportAsPdf} />
      </div>
      <Card
        title="Distribution by area"
        description={overall !== null ? `${formatNumber(totals.released)} of ${formatNumber(totals.allocated)} allocated sacks released (${formatPercent(overall, 0)})` : periodLabel}
        padded={false}
        className="mb-6"
      >
        <DataTable
          rowKey="areaId"
          rows={areas}
          emptyTitle="No distributions in this period"
          emptyDescription="Completed distributions by area appear here."
          columns={[
            { key: 'name', header: 'Area', sortable: true, className: 'font-medium text-slate-900' },
            { key: 'trips', header: 'Trips', align: 'right', sortable: true, render: (r) => formatNumber(r.trips) },
            { key: 'allocated', header: 'Allocated', align: 'right', sortable: true, render: (r) => formatNumber(r.allocated) },
            { key: 'released', header: 'Released', align: 'right', sortable: true, render: (r) => formatNumber(r.released) },
            { key: 'fillRate', header: 'Released vs allocated', align: 'right', sortable: true, sortValue: (r) => r.fillRate ?? -1, render: (r) => formatPercent(r.fillRate, 0) },
            { key: 'share', header: 'Share', align: 'right', sortable: true, render: (r) => formatPercent(r.share, 0) },
          ]}
        />
      </Card>

      <Card title="Schedules in the period" padded={false}>
        <DataTable
          rowKey="id"
          rows={list.data}
          pageSize={15}
          emptyTitle="No schedules in this period"
          columns={[
            { key: 'refNo', header: 'Reference', className: 'font-medium text-slate-900' },
            { key: 'date', header: 'Date', render: (r) => formatDate(r.date) },
            { key: 'areaName', header: 'Area' },
            { key: 'allocatedQty', header: 'Allocated', align: 'right', render: (r) => formatNumber(r.allocatedQty) },
            { key: 'releasedQty', header: 'Released', align: 'right', render: (r) => (r.releasedQty ? formatNumber(r.releasedQty) : '—') },
            { key: 'status', header: 'Status', render: (r) => <StatusBadge map={DISTRIBUTION_STATUS} value={r.status} /> },
          ]}
        />
      </Card>
    </>
  )
}

function DeliveryReport({ from, to, periodLabel }) {
  const { profile } = useAuth()
  const load = useCallback(() => fetchAll(deliveriesInRangeQuery(from, to)), [from, to])
  const { data, error } = useAsyncData(load)

  if (error) return <Alert tone="danger">{error.message}</Alert>
  if (!data) return <PageLoader />

  const totals = {
    expected: sumOf(data, 'expectedQty'),
    counted: sumOf(data, 'countedQty'),
    accepted: sumOf(data, 'acceptedQty'),
  }
  const columns = [
    { header: 'Receiving no.', key: 'refNo', width: 18 },
    { header: 'Date', key: 'date' },
    { header: 'Request', key: 'request', width: 16 },
    { header: 'Expected', key: 'expected', numeric: true, align: 'right' },
    { header: 'Counted', key: 'counted', numeric: true, align: 'right' },
    { header: 'Accepted', key: 'accepted', numeric: true, align: 'right' },
    { header: 'Status', key: 'status' },
  ]
  const printable = data.map((d) => ({
    refNo: d.refNo,
    date: formatDate(d.deliveryDate),
    request: d.requestRefNo || 'Unplanned',
    expected: formatNumber(d.expectedQty),
    counted: formatNumber(d.countedQty),
    accepted: d.acceptedQty ? formatNumber(d.acceptedQty) : '—',
    status: DELIVERY_STATUS[d.status]?.label || d.status,
  }))
  const fileName = `bigastrack-delivery-report_${from}_to_${to}`

  const exportAsExcel = () =>
    exportExcel({
      fileName,
      sheets: [
        {
          name: 'Deliveries',
          title: 'Deliveries received',
          subtitle: periodLabel,
          columns,
          rows: data.map((d, i) => ({ ...printable[i], expected: d.expectedQty, counted: d.countedQty, accepted: d.acceptedQty ?? 0 })),
          totals: { refNo: 'Total', expected: totals.expected, counted: totals.counted, accepted: totals.accepted },
        },
      ],
    })

  const exportAsPdf = () =>
    exportPdf({
      fileName,
      title: 'Delivery report',
      subtitle: periodLabel,
      generatedBy: profile.name,
      sections: [
        {
          columns,
          rows: printable,
          totals: { refNo: 'Total', expected: formatNumber(totals.expected), counted: formatNumber(totals.counted), accepted: formatNumber(totals.accepted) },
        },
      ],
    })

  return (
    <>
      <div className="mb-4 flex justify-end">
        <ExportButtons onExcel={exportAsExcel} onPdf={exportAsPdf} />
      </div>
      <Card
        title="Deliveries received"
        description={`${formatNumber(totals.accepted)} sacks accepted from ${formatNumber(data.length)} ${data.length === 1 ? 'delivery' : 'deliveries'}`}
        padded={false}
      >
        <DataTable
          rowKey="id"
          rows={data}
          pageSize={15}
          emptyTitle="No deliveries in this period"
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

export default function Reports() {
  const [tab, setTab] = useState('inventory')
  const [preset, setPreset] = useState('month')
  const [custom, setCustom] = useState({ from: startOfMonth(today()), to: today() })

  const { viewDate } = useViewDate()
  const period = resolvePeriod(preset, custom, viewDate)
  const problem =
    !period.from || !period.to
      ? 'Choose both dates.'
      : period.from > period.to
        ? 'The start date must be on or before the end date.'
        : period.to > today()
          ? 'The end date cannot be in the future.'
          : ''
  const periodLabel = `${formatDate(period.from)} to ${formatDate(period.to)}`

  return (
    <>
      <PageHeader title="Reports" description="Inventory, distribution and delivery reports. Print or export." />

      <Card className="mb-6">
        <div className="flex flex-wrap items-end gap-4">
          <div>
            <p className="mb-1 block text-sm font-medium text-slate-700">Report</p>
            <SegmentedControl options={TABS} value={tab} onChange={setTab} label="Report type" />
          </div>
          <Field label="Period" htmlFor="period">
            <select id="period" value={preset} onChange={(e) => setPreset(e.target.value)} className={`${inputClass()} w-44`}>
              {PRESETS.map((p) => (
                <option key={p.value} value={p.value}>
                  {p.label}
                </option>
              ))}
            </select>
          </Field>
          {preset === 'custom' && (
            <>
              <Field label="From" htmlFor="from">
                <input id="from" type="date" max={today()} value={custom.from} onChange={(e) => setCustom((c) => ({ ...c, from: e.target.value }))} className={inputClass()} />
              </Field>
              <Field label="To" htmlFor="to">
                <input id="to" type="date" max={today()} value={custom.to} onChange={(e) => setCustom((c) => ({ ...c, to: e.target.value }))} className={inputClass()} />
              </Field>
            </>
          )}
          {!problem && <p className="pb-2 text-sm text-slate-500">{periodLabel}</p>}
        </div>
      </Card>

      {problem ? (
        <Alert tone="warning">{problem}</Alert>
      ) : (
        <>
          {tab === 'inventory' && <InventoryReport key={`${period.from}${period.to}`} from={period.from} to={period.to} periodLabel={periodLabel} />}
          {tab === 'distribution' && <DistributionReport key={`${period.from}${period.to}`} from={period.from} to={period.to} periodLabel={periodLabel} />}
          {tab === 'deliveries' && <DeliveryReport key={`${period.from}${period.to}`} from={period.from} to={period.to} periodLabel={periodLabel} />}
        </>
      )}
    </>
  )
}
