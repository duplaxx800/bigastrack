import { useCallback, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import Alert from '../../components/common/Alert'
import { StatusBadge } from '../../components/common/Badge'
import Button from '../../components/common/Button'
import Card from '../../components/common/Card'
import DescriptionList from '../../components/common/DescriptionList'
import Field from '../../components/common/Field'
import { inputClass } from '../../components/common/fieldStyles'
import PageHeader from '../../components/common/PageHeader'
import { PageLoader } from '../../components/common/Spinner'
import { Check, X } from '../../components/common/icons'
import { can } from '../../constants/roles'
import { DELIVERY_STATUS } from '../../constants/status'
import { useActor, useAuth } from '../../hooks/useAuth'
import { useLiveDoc } from '../../hooks/useFirestore'
import useToast from '../../hooks/useToast'
import { deliveryRef, resolveDelivery } from '../../services/firestore/receiving'
import { formatDate, formatTimestamp } from '../../utils/dates'
import { formatNumber } from '../../utils/format'
import { isPositiveInt, toInt } from '../../utils/validators'

function CheckItem({ ok, label }) {
  const Icon = ok ? Check : X
  return (
    <li className="flex items-center gap-2 text-sm text-slate-700">
      <Icon className={`h-4 w-4 ${ok ? 'text-brand-600' : 'text-red-600'}`} aria-hidden="true" />
      {label}
    </li>
  )
}

function ResolvePanel({ delivery }) {
  const actor = useActor()
  const toast = useToast()
  const [action, setAction] = useState('accept')
  const [quantity, setQuantity] = useState(String(delivery.countedQty))
  const [note, setNote] = useState('')
  const [errors, setErrors] = useState({})
  const [formError, setFormError] = useState('')
  const [busy, setBusy] = useState(false)

  const submit = async (event) => {
    event.preventDefault()
    setFormError('')
    const next = {}
    const acceptedQty = toInt(quantity)
    if (action === 'accept' && (!isPositiveInt(acceptedQty) || acceptedQty > delivery.countedQty)) {
      next.quantity = `Enter a whole number between 1 and ${formatNumber(delivery.countedQty)}.`
    }
    if (!note.trim()) next.note = 'Record how the discrepancy was settled.'
    setErrors(next)
    if (Object.keys(next).length) return

    setBusy(true)
    try {
      await resolveDelivery(delivery.id, { action, acceptedQty, note: note.trim() }, actor)
      toast.success(action === 'accept' ? 'Delivery accepted and added to stock.' : 'Delivery rejected.')
    } catch (error) {
      setFormError(error.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <Card title="Resolve this delivery" description="Decide what happens to the rice that was put on hold.">
      <form onSubmit={submit} noValidate className="space-y-4">
        {formError && <Alert tone="danger">{formError}</Alert>}
        <fieldset className="space-y-2 text-sm text-slate-700">
          <legend className="sr-only">Resolution</legend>
          <label className="flex items-center gap-3">
            <input type="radio" name="resolution" checked={action === 'accept'} onChange={() => setAction('accept')} className="h-4 w-4 border-slate-300 text-brand-700 focus:ring-brand-600" />
            Accept an agreed quantity into inventory
          </label>
          <label className="flex items-center gap-3">
            <input type="radio" name="resolution" checked={action === 'reject'} onChange={() => setAction('reject')} className="h-4 w-4 border-slate-300 text-brand-700 focus:ring-brand-600" />
            Reject the delivery
          </label>
        </fieldset>

        {action === 'accept' && (
          <Field label="Quantity accepted (sacks)" htmlFor="acceptedQty" required error={errors.quantity} hint={`Counted: ${formatNumber(delivery.countedQty)} sacks`}>
            <input id="acceptedQty" type="number" min="1" step="1" value={quantity} onChange={(e) => setQuantity(e.target.value)} className={inputClass(!!errors.quantity)} />
          </Field>
        )}
        <Field label="Resolution note" htmlFor="resolutionNote" required error={errors.note}>
          <textarea id="resolutionNote" rows={3} value={note} onChange={(e) => setNote(e.target.value)} className={inputClass(!!errors.note)} />
        </Field>
        <Button type="submit" variant={action === 'reject' ? 'danger' : 'primary'} loading={busy}>
          {action === 'accept' ? 'Accept delivery' : 'Reject delivery'}
        </Button>
      </form>
    </Card>
  )
}

export default function ReceivingDetail() {
  const { id } = useParams()
  const { profile } = useAuth()
  const buildRef = useCallback(() => deliveryRef(id), [id])
  const { data: delivery, loading } = useLiveDoc(buildRef)

  if (loading) return <PageLoader />
  if (!delivery) {
    return (
      <>
        <PageHeader title="Receiving report" backTo="/inventory/receiving" backLabel="Back to receiving" />
        <Alert tone="danger">This receiving report could not be found.</Alert>
      </>
    )
  }

  const difference = delivery.countedQty - delivery.expectedQty

  return (
    <>
      <PageHeader
        title={
          <span className="inline-flex flex-wrap items-center gap-3">
            {delivery.refNo}
            <StatusBadge map={DELIVERY_STATUS} value={delivery.status} />
          </span>
        }
        description="Receiving report"
        backTo="/inventory/receiving"
        backLabel="Back to receiving"
      />

      {delivery.status === 'discrepancy' && (
        <Alert tone="warning" title="This delivery is on hold" className="mb-6">
          The rice has not been added to stock. Coordinate with NFA, then resolve the delivery below.
        </Alert>
      )}

      <div className="grid gap-6 xl:grid-cols-3">
        <div className="space-y-6 xl:col-span-2">
          <Card title="Delivery details">
            <DescriptionList
              items={[
                { label: 'Delivery date', value: formatDate(delivery.deliveryDate) },
                { label: 'Receipt no.', value: delivery.receiptNo || '—' },
                {
                  label: 'Restock request',
                  value: delivery.requestId ? (
                    <Link to={`/supply/${delivery.requestId}`} className="text-brand-700 hover:underline">
                      {delivery.requestRefNo}
                    </Link>
                  ) : (
                    'Unplanned delivery'
                  ),
                },
                { label: 'Source', value: delivery.source },
                { label: 'Expected', value: `${formatNumber(delivery.expectedQty)} sacks` },
                { label: 'Counted', value: `${formatNumber(delivery.countedQty)} sacks${difference !== 0 ? ` (${difference > 0 ? '+' : '−'}${formatNumber(Math.abs(difference))})` : ''}` },
                { label: 'Accepted into stock', value: delivery.acceptedQty ? `${formatNumber(delivery.acceptedQty)} sacks` : '—' },
                { label: 'Recorded by', value: [delivery.createdByName, formatTimestamp(delivery.createdAt)].filter(Boolean).join(', ') },
              ]}
            />
            {delivery.notes && (
              <div className="mt-5 border-t border-slate-100 pt-4 text-sm">
                <p className="text-slate-500">Notes</p>
                <p className="mt-0.5 text-slate-800">{delivery.notes}</p>
              </div>
            )}
            {delivery.resolutionNote && (
              <div className="mt-4 text-sm">
                <p className="text-slate-500">Resolution</p>
                <p className="mt-0.5 text-slate-800">{delivery.resolutionNote}</p>
              </div>
            )}
          </Card>

          {delivery.status === 'discrepancy' && can(profile.role, 'manageInventory') && <ResolvePanel delivery={delivery} />}
        </div>

        <Card title="Inspection">
          <ul className="space-y-2.5">
            <CheckItem ok={delivery.docsVerified} label="Documents match the order" />
            <CheckItem ok={delivery.sealsIntact} label="Seals and sacks intact" />
            <CheckItem ok={delivery.qualityOk} label="Quantity and quality acceptable" />
          </ul>
        </Card>
      </div>
    </>
  )
}
