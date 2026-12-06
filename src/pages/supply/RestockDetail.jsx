import { useCallback, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import Alert from '../../components/common/Alert'
import { StatusBadge } from '../../components/common/Badge'
import Button from '../../components/common/Button'
import Card from '../../components/common/Card'
import ConfirmDialog from '../../components/common/ConfirmDialog'
import DataTable from '../../components/common/DataTable'
import DescriptionList from '../../components/common/DescriptionList'
import Field from '../../components/common/Field'
import { inputClass } from '../../components/common/fieldStyles'
import LinkButton from '../../components/common/LinkButton'
import Modal from '../../components/common/Modal'
import PageHeader from '../../components/common/PageHeader'
import { PageLoader } from '../../components/common/Spinner'
import Timeline from '../../components/common/Timeline'
import { Pencil, PackageCheck, Trash2 } from '../../components/common/icons'
import { can } from '../../constants/roles'
import { DELIVERY_STATUS, REQUEST_STATUS } from '../../constants/status'
import { useActor, useAuth } from '../../hooks/useAuth'
import { useLiveDoc, useLiveQuery } from '../../hooks/useFirestore'
import useToast from '../../hooks/useToast'
import { deliveriesForRequestQuery } from '../../services/firestore/receiving'
import { deleteRequest, requestRef, transitionRequest } from '../../services/firestore/supply'
import { formatDate, formatTimestamp, today } from '../../utils/dates'
import { formatNumber } from '../../utils/format'
import { isPositiveInt, toInt } from '../../utils/validators'

function ApproveForm({ request, busy, error, onSubmit, onClose }) {
  const [quantity, setQuantity] = useState(String(request.requestedQty))
  const [reference, setReference] = useState('')
  const [note, setNote] = useState('')
  const [invalid, setInvalid] = useState('')

  const submit = (event) => {
    event.preventDefault()
    const approvedQty = toInt(quantity)
    if (!isPositiveInt(approvedQty)) return setInvalid('Enter a whole number of sacks greater than zero.')
    setInvalid('')
    onSubmit({ approvedQty, nfaReference: reference.trim(), note: note.trim() })
  }

  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      {error && <Alert tone="danger">{error}</Alert>}
      <Field label="Approved quantity (sacks)" htmlFor="approvedQty" required error={invalid} hint={`Requested: ${formatNumber(request.requestedQty)} sacks`}>
        <input id="approvedQty" type="number" min="1" step="1" value={quantity} onChange={(e) => setQuantity(e.target.value)} className={inputClass(!!invalid)} />
      </Field>
      <Field label="NFA reference" htmlFor="nfaRef" hint="Optional. The approval or control number given by NFA.">
        <input id="nfaRef" type="text" value={reference} onChange={(e) => setReference(e.target.value)} className={inputClass()} />
      </Field>
      <Field label="Note" htmlFor="approveNote">
        <textarea id="approveNote" rows={2} value={note} onChange={(e) => setNote(e.target.value)} className={inputClass()} />
      </Field>
      <div className="flex justify-end gap-2">
        <Button variant="secondary" onClick={onClose} disabled={busy}>Cancel</Button>
        <Button type="submit" loading={busy}>Record approval</Button>
      </div>
    </form>
  )
}

function ScheduleForm({ request, busy, error, onSubmit, onClose }) {
  const [date, setDate] = useState(request.scheduledDate || '')
  const [invalid, setInvalid] = useState('')

  const submit = (event) => {
    event.preventDefault()
    if (!date) return setInvalid('Choose the delivery date.')
    onSubmit({ scheduledDate: date })
  }

  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      {error && <Alert tone="danger">{error}</Alert>}
      <Field label="Scheduled delivery date" htmlFor="scheduledDate" required error={invalid} hint="The date the rice is agreed to be withdrawn and delivered.">
        <input id="scheduledDate" type="date" min={today()} value={date} onChange={(e) => setDate(e.target.value)} className={inputClass(!!invalid)} />
      </Field>
      <div className="flex justify-end gap-2">
        <Button variant="secondary" onClick={onClose} disabled={busy}>Cancel</Button>
        <Button type="submit" loading={busy}>Confirm schedule</Button>
      </div>
    </form>
  )
}

function NoteForm({ label, required, submitLabel, tone = 'primary', busy, error, onSubmit, onClose }) {
  const [note, setNote] = useState('')
  const [invalid, setInvalid] = useState('')

  const submit = (event) => {
    event.preventDefault()
    if (required && !note.trim()) return setInvalid('This field is required.')
    onSubmit({ note: note.trim() })
  }

  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      {error && <Alert tone="danger">{error}</Alert>}
      <Field label={label} htmlFor="actionNote" required={required} error={invalid}>
        <textarea id="actionNote" rows={3} value={note} onChange={(e) => setNote(e.target.value)} className={inputClass(!!invalid)} />
      </Field>
      <div className="flex justify-end gap-2">
        <Button variant="secondary" onClick={onClose} disabled={busy}>Back</Button>
        <Button type="submit" variant={tone} loading={busy}>{submitLabel}</Button>
      </div>
    </form>
  )
}

export default function RestockDetail() {
  const { id } = useParams()
  const navigate = useNavigate()
  const actor = useActor()
  const toast = useToast()
  const { profile } = useAuth()

  const buildRef = useCallback(() => requestRef(id), [id])
  const buildDeliveries = useCallback(() => deliveriesForRequestQuery(id), [id])
  const { data: request, loading } = useLiveDoc(buildRef)
  const deliveries = useLiveQuery(buildDeliveries)

  const [modal, setModal] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  if (loading) return <PageLoader />
  if (!request) {
    return (
      <>
        <PageHeader title="Restock request" backTo="/supply" backLabel="Back to requests" />
        <Alert tone="danger">This request could not be found.</Alert>
      </>
    )
  }

  const canManage = can(profile.role, 'manageSupply')
  const status = request.status

  const close = () => {
    setModal(null)
    setError('')
  }

  const run = async (action, payload, message) => {
    setBusy(true)
    setError('')
    try {
      await transitionRequest(id, action, payload, actor)
      toast.success(message)
      close()
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  const remove = async () => {
    setBusy(true)
    try {
      await deleteRequest(id)
      toast.success('Draft deleted.')
      navigate('/supply')
    } catch (err) {
      setError(err.message)
      setBusy(false)
    }
  }

  const basis = request.basis

  return (
    <>
      <PageHeader
        title={
          <span className="inline-flex flex-wrap items-center gap-3">
            {request.refNo}
            <StatusBadge map={REQUEST_STATUS} value={status} />
          </span>
        }
        description="Restock request to the National Food Authority"
        backTo="/supply"
        backLabel="Back to requests"
      />

      {status === 'needs_revision' && (
        <Alert tone="warning" title="NFA asked for changes" className="mb-6">
          {request.history?.filter((h) => h.status === 'needs_revision').at(-1)?.note || 'Update the request and submit it again.'}
        </Alert>
      )}

      <div className="grid gap-6 xl:grid-cols-3">
        <div className="space-y-6 xl:col-span-2">
          <Card title="Request details">
            <DescriptionList
              items={[
                { label: 'Quantity requested', value: `${formatNumber(request.requestedQty)} sacks` },
                { label: 'Quantity approved', value: request.approvedQty ? `${formatNumber(request.approvedQty)} sacks` : '—' },
                { label: 'Needed by', value: formatDate(request.neededBy) },
                { label: 'Scheduled delivery', value: formatDate(request.scheduledDate) },
                { label: 'NFA reference', value: request.nfaReference || '—' },
                { label: 'Quantity received', value: request.receivedQty ? `${formatNumber(request.receivedQty)} sacks` : '—' },
                { label: 'Created by', value: request.createdByName },
                { label: 'Created', value: formatTimestamp(request.createdAt) },
                { label: 'Reason', value: request.reason || '—' },
                { label: 'Notes', value: request.notes || '—' },
              ]}
            />
            {basis && (
              <p className="mt-5 border-t border-slate-100 pt-4 text-sm text-slate-500">
                When the request was prepared, stock on hand was {formatNumber(basis.onHand)} sacks
                {basis.forecastPerDay ? `, forecast demand ${formatNumber(basis.forecastPerDay)} sacks per day` : ''}
                {basis.suggestedQty ? ` and the suggested quantity was ${formatNumber(basis.suggestedQty)} sacks` : ''}.
              </p>
            )}
          </Card>

          <Card title="Deliveries received" padded={false}>
            <DataTable
              rowKey="id"
              rows={deliveries.data}
              loading={deliveries.loading}
              pageSize={5}
              onRowClick={(row) => navigate(`/inventory/receiving/${row.id}`)}
              emptyTitle="Nothing received yet"
              emptyDescription="Receiving reports for this request will be listed here."
              columns={[
                { key: 'refNo', header: 'Receiving no.', className: 'font-medium text-slate-900' },
                { key: 'deliveryDate', header: 'Date', render: (r) => formatDate(r.deliveryDate) },
                { key: 'countedQty', header: 'Counted', align: 'right', render: (r) => formatNumber(r.countedQty) },
                { key: 'status', header: 'Status', render: (r) => <StatusBadge map={DELIVERY_STATUS} value={r.status} /> },
              ]}
            />
          </Card>
        </div>

        <div className="contents xl:block xl:space-y-6">
          {canManage && !['received', 'cancelled'].includes(status) && (
            <Card title="Actions" className="order-first xl:order-none">
              <div className="flex flex-col gap-2">
                {(status === 'draft' || status === 'needs_revision') && (
                  <>
                    <LinkButton to={`/supply/${id}/edit`} icon={Pencil} variant={status === 'needs_revision' ? 'primary' : 'secondary'}>
                      {status === 'needs_revision' ? 'Edit and resubmit' : 'Edit draft'}
                    </LinkButton>
                    {status === 'draft' && (
                      <Button onClick={() => run('submit', {}, 'Request submitted to NFA.')} loading={busy}>
                        Submit to NFA
                      </Button>
                    )}
                  </>
                )}
                {status === 'submitted' && (
                  <>
                    <Button onClick={() => setModal('approve')}>Record NFA approval</Button>
                    <Button variant="secondary" onClick={() => setModal('revise')}>Request revision</Button>
                  </>
                )}
                {status === 'approved' && <Button onClick={() => setModal('schedule')}>Confirm delivery schedule</Button>}
                {status === 'scheduled' && (
                  <>
                    <LinkButton to={`/inventory/receiving/new?requestId=${id}`} variant="primary" icon={PackageCheck}>
                      Receive delivery
                    </LinkButton>
                    <Button variant="secondary" onClick={() => setModal('schedule')}>Change schedule</Button>
                  </>
                )}
                {status === 'approved' && (
                  <LinkButton to={`/inventory/receiving/new?requestId=${id}`} icon={PackageCheck}>
                    Receive delivery
                  </LinkButton>
                )}
                {status === 'draft' && (
                  <Button variant="ghost" icon={Trash2} onClick={() => setModal('delete')}>
                    Delete draft
                  </Button>
                )}
                {status !== 'draft' && (
                  <Button variant="ghost" onClick={() => setModal('cancel')}>
                    Cancel request
                  </Button>
                )}
              </div>
            </Card>
          )}

          <Card title="History">
            <Timeline entries={request.history} statusMap={REQUEST_STATUS} />
          </Card>
        </div>
      </div>

      <Modal open={modal === 'approve'} title="Record NFA approval" onClose={close}>
        <ApproveForm request={request} busy={busy} error={error} onClose={close} onSubmit={(p) => run('approve', p, 'Approval recorded.')} />
      </Modal>
      <Modal open={modal === 'schedule'} title="Delivery schedule" onClose={close}>
        <ScheduleForm request={request} busy={busy} error={error} onClose={close} onSubmit={(p) => run('schedule', p, 'Delivery scheduled.')} />
      </Modal>
      <Modal open={modal === 'revise'} title="Request revision" onClose={close}>
        <NoteForm label="What needs to change?" required submitLabel="Send back for revision" busy={busy} error={error} onClose={close} onSubmit={(p) => run('revise', p, 'Request sent back for revision.')} />
      </Modal>
      <Modal open={modal === 'cancel'} title="Cancel request" onClose={close}>
        <NoteForm label="Reason for cancelling" submitLabel="Cancel request" tone="danger" busy={busy} error={error} onClose={close} onSubmit={(p) => run('cancel', p, 'Request cancelled.')} />
      </Modal>
      <ConfirmDialog open={modal === 'delete'} title="Delete this draft?" confirmLabel="Delete draft" tone="danger" loading={busy} error={error} onConfirm={remove} onClose={close}>
        <p>The draft {request.refNo} will be removed permanently.</p>
      </ConfirmDialog>
    </>
  )
}
