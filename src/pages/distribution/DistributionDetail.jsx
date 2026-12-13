import { useCallback, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import Alert from '../../components/common/Alert'
import Badge, { DueStatusBadge } from '../../components/common/Badge'
import Button from '../../components/common/Button'
import Card from '../../components/common/Card'
import ConfirmDialog from '../../components/common/ConfirmDialog'
import DescriptionList from '../../components/common/DescriptionList'
import Field from '../../components/common/Field'
import { inputClass } from '../../components/common/fieldStyles'
import LinkButton from '../../components/common/LinkButton'
import Modal from '../../components/common/Modal'
import PageHeader from '../../components/common/PageHeader'
import { PageLoader } from '../../components/common/Spinner'
import Timeline from '../../components/common/Timeline'
import { Check, Pencil } from '../../components/common/icons'
import { can } from '../../constants/roles'
import { DISTRIBUTION_STATUS, OPEN_DISTRIBUTION_STATUSES } from '../../constants/status'
import { useActor, useAuth } from '../../hooks/useAuth'
import useAllocationCheck from '../../hooks/useAllocationCheck'
import useAppData from '../../hooks/useAppData'
import { useLiveDoc } from '../../hooks/useFirestore'
import useToast from '../../hooks/useToast'
import { advanceDistribution, completeDistribution, distributionRef } from '../../services/firestore/distribution'
import { formatDate, formatTimestamp, today } from '../../utils/dates'
import { formatNumber } from '../../utils/format'
import { isPositiveInt, toInt } from '../../utils/validators'

const STEPS = [
  { key: 'scheduled', label: 'Scheduled' },
  { key: 'coordinated', label: 'Barangay or LGU informed' },
  { key: 'prepared', label: 'Rice prepared' },
  { key: 'completed', label: 'Released' },
]

function Stepper({ status }) {
  const current = STEPS.findIndex((step) => step.key === status)
  return (
    <ol className="grid gap-3 sm:grid-cols-4">
      {STEPS.map((step, index) => {
        const done = status === 'completed' || index < current
        const active = index === current && status !== 'completed'
        return (
          <li key={step.key} className="flex items-center gap-3 sm:flex-col sm:items-start">
            <span
              className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-medium ${
                done ? 'bg-brand-700 text-white' : active ? 'border-2 border-brand-700 text-brand-700' : 'border border-slate-300 text-slate-400'
              }`}
            >
              {done ? <Check className="h-4 w-4" aria-hidden="true" /> : index + 1}
            </span>
            <span className={`text-sm ${done || active ? 'font-medium text-slate-900' : 'text-slate-500'}`}>{step.label}</span>
          </li>
        )
      })}
    </ol>
  )
}

function CoordinateForm({ busy, error, onSubmit, onClose }) {
  const [date, setDate] = useState(today())
  const [who, setWho] = useState('')
  const [invalid, setInvalid] = useState('')

  const submit = (event) => {
    event.preventDefault()
    if (!date || !who.trim()) return setInvalid('Enter the date and who was informed.')
    onSubmit({ coordinatedOn: date, coordinatedWith: who.trim() })
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      {error && <Alert tone="danger">{error}</Alert>}
      {invalid && <Alert tone="danger">{invalid}</Alert>}
      <Field label="Date informed" htmlFor="coordinatedOn" required>
        <input id="coordinatedOn" type="date" max={today()} value={date} onChange={(e) => setDate(e.target.value)} className={inputClass()} />
      </Field>
      <Field label="Informed" htmlFor="coordinatedWith" required hint="E.g. barangay captain's office or LGU focal person.">
        <input id="coordinatedWith" type="text" value={who} onChange={(e) => setWho(e.target.value)} className={inputClass()} />
      </Field>
      <div className="flex justify-end gap-2">
        <Button variant="secondary" onClick={onClose} disabled={busy}>Cancel</Button>
        <Button type="submit" loading={busy}>Save</Button>
      </div>
    </form>
  )
}

function ReleaseForm({ distribution, onHand, busy, error, onSubmit, onClose }) {
  const [quantity, setQuantity] = useState(String(distribution.allocatedQty))
  const [date, setDate] = useState(today())
  const [note, setNote] = useState('')
  const [errors, setErrors] = useState({})

  const released = toInt(quantity)
  const differs = Number.isInteger(released) && released !== distribution.allocatedQty

  const submit = (event) => {
    event.preventDefault()
    const next = {}
    if (!isPositiveInt(released)) next.quantity = 'Enter a whole number of sacks greater than zero.'
    else if (released > onHand) next.quantity = `Only ${formatNumber(onHand)} sacks are on hand.`
    if (!date) next.date = 'Choose the release date.'
    if (differs && !note.trim()) next.note = 'Explain why the quantity differs from the allocation.'
    setErrors(next)
    if (Object.keys(next).length) return
    onSubmit({ releasedQty: released, releasedDate: date, note: note.trim() })
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      {error && <Alert tone="danger">{error}</Alert>}
      <p className="text-sm text-slate-600">
        Allocated: {formatNumber(distribution.allocatedQty)} sacks. Stock on hand: {formatNumber(onHand)} sacks.
      </p>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Quantity released (sacks)" htmlFor="released" required error={errors.quantity}>
          <input id="released" type="number" min="1" step="1" value={quantity} onChange={(e) => setQuantity(e.target.value)} className={inputClass(!!errors.quantity)} />
        </Field>
        <Field label="Release date" htmlFor="releasedDate" required error={errors.date}>
          <input id="releasedDate" type="date" max={today()} value={date} onChange={(e) => setDate(e.target.value)} className={inputClass(!!errors.date)} />
        </Field>
      </div>
      <Field label="Note" htmlFor="releaseNote" required={differs} error={errors.note}>
        <textarea id="releaseNote" rows={2} value={note} onChange={(e) => setNote(e.target.value)} className={inputClass(!!errors.note)} />
      </Field>
      <div className="flex justify-end gap-2">
        <Button variant="secondary" onClick={onClose} disabled={busy}>Cancel</Button>
        <Button type="submit" loading={busy}>Record release</Button>
      </div>
    </form>
  )
}

function CancelForm({ busy, error, onSubmit, onClose }) {
  const [note, setNote] = useState('')
  const [invalid, setInvalid] = useState('')

  const submit = (event) => {
    event.preventDefault()
    if (!note.trim()) return setInvalid('Give a reason for cancelling.')
    onSubmit({ note: note.trim() })
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      {error && <Alert tone="danger">{error}</Alert>}
      <Field label="Reason for cancelling" htmlFor="cancelNote" required error={invalid}>
        <textarea id="cancelNote" rows={3} value={note} onChange={(e) => setNote(e.target.value)} className={inputClass(!!invalid)} />
      </Field>
      <div className="flex justify-end gap-2">
        <Button variant="secondary" onClick={onClose} disabled={busy}>Back</Button>
        <Button type="submit" variant="danger" loading={busy}>Cancel schedule</Button>
      </div>
    </form>
  )
}

export default function DistributionDetail() {
  const { id } = useParams()
  const navigate = useNavigate()
  const actor = useActor()
  const toast = useToast()
  const { profile } = useAuth()
  const { stock } = useAppData()
  const { checks } = useAllocationCheck()

  const buildRef = useCallback(() => distributionRef(id), [id])
  const { data: distribution, loading } = useLiveDoc(buildRef)

  const [modal, setModal] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  if (loading) return <PageLoader />
  if (!distribution) {
    return (
      <>
        <PageHeader title="Distribution" backTo="/distribution" backLabel="Back to distribution" />
        <Alert tone="danger">This schedule could not be found.</Alert>
      </>
    )
  }

  const open = OPEN_DISTRIBUTION_STATUSES.includes(distribution.status)
  const canManage = can(profile.role, 'manageDistribution') && open
  const onHand = stock?.onHand ?? 0
  const check = checks.find((c) => c.id === id)

  const close = () => {
    setModal(null)
    setError('')
  }

  const run = async (task, message) => {
    setBusy(true)
    setError('')
    try {
      await task()
      toast.success(message)
      close()
      return true
    } catch (err) {
      setError(err.message)
      return false
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <PageHeader
        title={
          <span className="inline-flex flex-wrap items-center gap-3">
            {distribution.refNo}
            <DueStatusBadge map={DISTRIBUTION_STATUS} value={distribution.status} dueDate={distribution.date} dueStatuses={OPEN_DISTRIBUTION_STATUSES} />
          </span>
        }
        description={`${distribution.areaName}, ${formatDate(distribution.date)}`}
        backTo="/distribution"
        backLabel="Back to distribution"
      />

      {open && distribution.allocatedQty > onHand && (
        <Alert tone="warning" title="Stock on hand is below this allocation" className="mb-6">
          {formatNumber(onHand)} sacks are in the warehouse today and {formatNumber(distribution.allocatedQty)} are allocated. Releasing more than the stock on hand is not possible.
        </Alert>
      )}

      <Card className="mb-6">
        {distribution.status === 'cancelled' ? <p className="text-sm text-slate-600">This schedule was cancelled.</p> : <Stepper status={distribution.status} />}
      </Card>

      <div className="grid gap-6 xl:grid-cols-3">
        <div className="space-y-6 xl:col-span-2">
          <Card title="Details">
            <DescriptionList
              items={[
                { label: 'Area', value: distribution.areaName },
                { label: 'Distribution date', value: formatDate(distribution.date) },
                { label: 'Allocated', value: `${formatNumber(distribution.allocatedQty)} sacks` },
                { label: 'Released', value: distribution.releasedQty ? `${formatNumber(distribution.releasedQty)} sacks on ${formatDate(distribution.releasedDate)}` : '—' },
                { label: 'Barangay or LGU informed', value: distribution.coordinatedOn ? `${formatDate(distribution.coordinatedOn)}, ${distribution.coordinatedWith}` : '—' },
                {
                  label: 'Stock check',
                  value: !open ? '—' : check?.shortBy > 0 ? <Badge tone="warning">Short by {formatNumber(check.shortBy)} sacks</Badge> : <Badge tone="success">Covered</Badge>,
                },
                { label: 'Scheduled by', value: [distribution.createdByName, formatTimestamp(distribution.createdAt)].filter(Boolean).join(', ') },
                { label: 'Notes', value: distribution.notes || '—' },
              ]}
            />
            {distribution.releaseNote && (
              <div className="mt-5 border-t border-slate-100 pt-4 text-sm">
                <p className="text-slate-500">Release note</p>
                <p className="mt-0.5 text-slate-800">{distribution.releaseNote}</p>
              </div>
            )}
          </Card>

          <Card title="History">
            <Timeline entries={distribution.history} statusMap={DISTRIBUTION_STATUS} />
          </Card>
        </div>

        {canManage && (
          <Card title="Actions" className="order-first self-start xl:order-none">
            <div className="flex flex-col gap-2">
              {distribution.status === 'scheduled' && <Button onClick={() => setModal('coordinate')}>Record barangay or LGU notice</Button>}
              {distribution.status === 'coordinated' && <Button onClick={() => setModal('prepare')}>Mark rice as prepared</Button>}
              <Button variant={distribution.status === 'prepared' ? 'primary' : 'secondary'} onClick={() => setModal('release')}>
                Record release
              </Button>
              <LinkButton to={`/distribution/${id}/edit`} icon={Pencil}>
                Edit schedule
              </LinkButton>
              <Button variant="ghost" onClick={() => setModal('cancel')}>
                Cancel schedule
              </Button>
            </div>
          </Card>
        )}
      </div>

      <Modal open={modal === 'coordinate'} title="Barangay or LGU notice" onClose={close}>
        <CoordinateForm busy={busy} error={error} onClose={close} onSubmit={(p) => run(() => advanceDistribution(id, 'coordinate', p, actor), 'Notice recorded.')} />
      </Modal>
      <Modal open={modal === 'release'} title="Record release" onClose={close}>
        <ReleaseForm
          distribution={distribution}
          onHand={onHand}
          busy={busy}
          error={error}
          onClose={close}
          onSubmit={(p) => run(() => completeDistribution(id, p, actor), 'Release recorded and stock updated.')}
        />
      </Modal>
      <Modal open={modal === 'cancel'} title="Cancel schedule" onClose={close}>
        <CancelForm busy={busy} error={error} onClose={close} onSubmit={async (p) => (await run(() => advanceDistribution(id, 'cancel', p, actor), 'Schedule cancelled.')) && navigate('/distribution')} />
      </Modal>
      <ConfirmDialog
        open={modal === 'prepare'}
        title="Mark the rice as prepared?"
        confirmLabel="Mark as prepared"
        loading={busy}
        error={error}
        onConfirm={() => run(() => advanceDistribution(id, 'prepare', {}, actor), 'Rice marked as prepared.')}
        onClose={close}
      >
        <p>This confirms the rice for {distribution.areaName} has been set aside and is ready to release.</p>
      </ConfirmDialog>
    </>
  )
}
