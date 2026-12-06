import { useCallback, useState } from 'react'
import { useLocation, useNavigate, useParams } from 'react-router-dom'
import Alert from '../../components/common/Alert'
import Button from '../../components/common/Button'
import Card from '../../components/common/Card'
import Field from '../../components/common/Field'
import { inputClass } from '../../components/common/fieldStyles'
import PageHeader from '../../components/common/PageHeader'
import { PageLoader } from '../../components/common/Spinner'
import { useActor } from '../../hooks/useAuth'
import useAnalysis from '../../hooks/useAnalysis'
import useToast from '../../hooks/useToast'
import { useLiveDoc } from '../../hooks/useFirestore'
import { createRequest, requestRef, updateRequest } from '../../services/firestore/supply'
import { today } from '../../utils/dates'
import { formatNumber } from '../../utils/format'
import { hasErrors, isPositiveInt, toInt } from '../../utils/validators'

function RequestFormBody({ existing, presetQuantity }) {
  const navigate = useNavigate()
  const actor = useActor()
  const toast = useToast()
  const { analysis } = useAnalysis()

  const [values, setValues] = useState({
    quantity: String(existing?.requestedQty ?? presetQuantity ?? ''),
    neededBy: existing?.neededBy ?? '',
    reason: existing?.reason ?? '',
    notes: existing?.notes ?? '',
  })
  const [errors, setErrors] = useState({})
  const [formError, setFormError] = useState('')
  const [busy, setBusy] = useState(false)

  const set = (field) => (event) => setValues((v) => ({ ...v, [field]: event.target.value }))
  const quantity = toInt(values.quantity)
  const room = analysis?.restock.room
  const overRoom = analysis && Number.isInteger(quantity) && quantity > room

  const validate = () => {
    const next = {}
    if (!isPositiveInt(quantity)) next.quantity = 'Enter a whole number of sacks greater than zero.'
    if (!values.neededBy) next.neededBy = 'Choose the date the rice is needed.'
    else if (values.neededBy < today()) next.neededBy = 'The date cannot be in the past.'
    setErrors(next)
    return !hasErrors(next)
  }

  const save = async (submit) => {
    setFormError('')
    if (!validate()) return
    setBusy(true)
    try {
      const input = {
        requestedQty: quantity,
        neededBy: values.neededBy,
        reason: values.reason.trim(),
        notes: values.notes.trim(),
        basis: analysis && {
          onHand: analysis.onHand,
          forecastPerDay: analysis.demand.perDay !== null ? Math.round(analysis.demand.perDay) : null,
          suggestedQty: analysis.restock.suggestedQty,
        },
      }
      let id = existing?.id
      if (existing) await updateRequest(id, input, actor, { submit })
      else id = await createRequest(input, actor, { submit })
      toast.success(submit ? 'Request submitted to NFA.' : 'Draft saved.')
      navigate(`/supply/${id}`)
    } catch (error) {
      setFormError(error.message)
    } finally {
      setBusy(false)
    }
  }

  const resubmitting = existing?.status === 'needs_revision'

  return (
    <>
      <PageHeader
        title={existing ? `Edit ${existing.refNo}` : 'New restock request'}
        backTo={existing ? `/supply/${existing.id}` : '/supply'}
        backLabel={existing ? 'Back to request' : 'Back to requests'}
      />

      <div className="grid gap-6 xl:grid-cols-3">
        <Card title="Request details" className="xl:col-span-2">
          <div className="space-y-4">
            {formError && <Alert tone="danger">{formError}</Alert>}

            <div className="grid gap-4 sm:grid-cols-2">
              <Field
                label="Quantity requested (sacks)"
                htmlFor="quantity"
                required
                error={errors.quantity}
                hint={analysis && analysis.restock.suggestedQty > 0 ? `Suggested: ${formatNumber(analysis.restock.suggestedQty)} sacks` : undefined}
              >
                <input id="quantity" type="number" inputMode="numeric" min="1" step="1" value={values.quantity} onChange={set('quantity')} className={inputClass(!!errors.quantity)} />
              </Field>
              <Field label="Needed by" htmlFor="neededBy" required error={errors.neededBy}>
                <input id="neededBy" type="date" min={today()} value={values.neededBy} onChange={set('neededBy')} className={inputClass(!!errors.neededBy)} />
              </Field>
            </div>

            {overRoom && (
              <Alert tone="warning">
                Stock on hand plus approved deliveries leaves room for {formatNumber(room)} sacks. A request this large may not fit in the warehouse.
              </Alert>
            )}

            <Field label="Reason" htmlFor="reason" hint="For example, stock reached the reorder point or demand increased.">
              <input id="reason" type="text" value={values.reason} onChange={set('reason')} className={inputClass()} />
            </Field>
            <Field label="Notes" htmlFor="notes">
              <textarea id="notes" rows={3} value={values.notes} onChange={set('notes')} className={inputClass()} />
            </Field>
          </div>

          <div className="mt-6 flex flex-wrap justify-end gap-2 border-t border-slate-200 pt-4">
            <Button variant="secondary" onClick={() => navigate(-1)} disabled={busy}>
              Cancel
            </Button>
            {!resubmitting && (
              <Button variant="secondary" onClick={() => save(false)} disabled={busy}>
                Save draft
              </Button>
            )}
            <Button onClick={() => save(true)} loading={busy}>
              {resubmitting ? 'Resubmit to NFA' : 'Submit to NFA'}
            </Button>
          </div>
        </Card>

        <Card title="Current position">
          {analysis ? (
            <dl className="space-y-3 text-sm">
              <div className="flex justify-between gap-4">
                <dt className="text-slate-600">Stock on hand</dt>
                <dd className="font-medium tabular-nums">{formatNumber(analysis.onHand)} sacks</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-slate-600">Approved deliveries</dt>
                <dd className="font-medium tabular-nums">{formatNumber(analysis.inbound.qty)} sacks</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-slate-600">Room in the warehouse</dt>
                <dd className="font-medium tabular-nums">{formatNumber(analysis.restock.room)} sacks</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-slate-600">Forecast demand</dt>
                <dd className="font-medium tabular-nums">
                  {analysis.demand.perDay !== null ? `${formatNumber(analysis.demand.perDay)} sacks/day` : '—'}
                </dd>
              </div>
              {analysis.restock.suggestedQty > 0 && (
                <Button
                  variant="secondary"
                  size="sm"
                  className="w-full"
                  onClick={() => setValues((v) => ({ ...v, quantity: String(analysis.restock.suggestedQty) }))}
                >
                  Use suggested {formatNumber(analysis.restock.suggestedQty)} sacks
                </Button>
              )}
            </dl>
          ) : (
            <p className="text-sm text-slate-500">Loading current figures</p>
          )}
        </Card>
      </div>
    </>
  )
}

export default function RestockForm() {
  const { id } = useParams()
  const location = useLocation()
  const buildRef = useCallback(() => requestRef(id), [id])

  if (!id) return <RequestFormBody presetQuantity={location.state?.quantity} />
  return <EditLoader buildRef={buildRef} id={id} />
}

function EditLoader({ buildRef, id }) {
  const { data, loading } = useLiveDoc(buildRef)
  if (loading) return <PageLoader />
  if (!data) return <Alert tone="danger">This request could not be found.</Alert>
  if (!['draft', 'needs_revision'].includes(data.status)) {
    return <Alert tone="warning">Only drafts and requests that need revision can be edited.</Alert>
  }
  return <RequestFormBody key={id} existing={data} />
}
