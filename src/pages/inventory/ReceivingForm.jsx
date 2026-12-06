import { useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import Alert from '../../components/common/Alert'
import Button from '../../components/common/Button'
import Card from '../../components/common/Card'
import Field from '../../components/common/Field'
import { inputClass } from '../../components/common/fieldStyles'
import PageHeader from '../../components/common/PageHeader'
import { PageLoader } from '../../components/common/Spinner'
import { useActor } from '../../hooks/useAuth'
import useAppData from '../../hooks/useAppData'
import { useLiveQuery } from '../../hooks/useFirestore'
import useToast from '../../hooks/useToast'
import { createDelivery } from '../../services/firestore/receiving'
import { openRequestsQuery } from '../../services/firestore/supply'
import { formatDate, today } from '../../utils/dates'
import { formatNumber } from '../../utils/format'
import { hasErrors, isPositiveInt, toInt } from '../../utils/validators'

const CHECKS = [
  { key: 'docsVerified', label: 'Delivery documents match the order' },
  { key: 'sealsIntact', label: 'Seals and sacks are intact, with no sign of tampering' },
  { key: 'qualityOk', label: 'Quantity and quality are fit for distribution' },
]

function ReceivingFormBody({ requests, initialRequestId }) {
  const navigate = useNavigate()
  const actor = useActor()
  const toast = useToast()
  const { stock, settings } = useAppData()

  const [values, setValues] = useState({
    requestId: initialRequestId,
    deliveryDate: today(),
    receiptNo: '',
    expectedManual: '',
    counted: '',
    docsVerified: false,
    sealsIntact: false,
    qualityOk: false,
    decision: null,
    notes: '',
  })
  const [errors, setErrors] = useState({})
  const [formError, setFormError] = useState('')
  const [busy, setBusy] = useState(false)

  const request = requests.find((r) => r.id === values.requestId)
  const expectedQty = request ? (request.approvedQty ?? request.requestedQty) : toInt(values.expectedManual)
  const counted = toInt(values.counted)
  const allChecked = values.docsVerified && values.sealsIntact && values.qualityOk
  const matches = Number.isInteger(counted) && counted === expectedQty
  const decision = values.decision ?? (allChecked && matches ? 'accept' : 'hold')
  const effectiveDecision = decision === 'accept' && !allChecked ? 'hold' : decision
  const room = Math.max(settings.capacity - (stock?.onHand ?? 0), 0)

  const set = (field) => (event) => setValues((v) => ({ ...v, [field]: event.target.value }))
  const toggle = (field) => (event) => setValues((v) => ({ ...v, [field]: event.target.checked }))

  const validate = () => {
    const next = {}
    if (!values.deliveryDate) next.deliveryDate = 'Choose the delivery date.'
    else if (values.deliveryDate > today()) next.deliveryDate = 'The date cannot be in the future.'
    if (!request && !isPositiveInt(expectedQty)) next.expectedManual = 'Enter the quantity on the delivery receipt.'
    if (!isPositiveInt(counted)) next.counted = 'Enter the number of sacks counted.'
    if (effectiveDecision === 'accept' && Number.isInteger(counted) && counted !== expectedQty && !values.notes.trim()) {
      next.notes = 'Explain the difference between the expected and counted quantity.'
    }
    if (effectiveDecision === 'hold' && !values.notes.trim()) next.notes = 'Describe the problem so it can be settled with NFA.'
    setErrors(next)
    return !hasErrors(next)
  }

  const submit = async (event) => {
    event.preventDefault()
    setFormError('')
    if (!validate()) return

    setBusy(true)
    try {
      const id = await createDelivery(
        {
          requestId: request?.id,
          expectedQty,
          countedQty: counted,
          deliveryDate: values.deliveryDate,
          receiptNo: values.receiptNo.trim(),
          docsVerified: values.docsVerified,
          sealsIntact: values.sealsIntact,
          qualityOk: values.qualityOk,
          decision: effectiveDecision,
          notes: values.notes.trim(),
        },
        actor,
      )
      toast.success(effectiveDecision === 'accept' ? 'Delivery accepted and added to stock.' : 'Delivery recorded and put on hold.')
      navigate(`/inventory/receiving/${id}`)
    } catch (error) {
      setFormError(error.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <PageHeader title="Receive delivery" description="Check the delivery against the order, then accept it or hold it for review." backTo="/inventory/receiving" backLabel="Back to receiving" />

      <form onSubmit={submit} noValidate>
        <div className="grid gap-6 xl:grid-cols-3">
          <div className="space-y-6 xl:col-span-2">
            <Card title="Delivery">
              <div className="space-y-4">
                {formError && <Alert tone="danger">{formError}</Alert>}

                <Field label="Restock request" htmlFor="requestId" hint="Choose the request this delivery fulfils, or record an unplanned delivery.">
                  <select id="requestId" value={values.requestId} onChange={set('requestId')} className={inputClass()}>
                    <option value="">Unplanned delivery (no request)</option>
                    {requests.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.refNo}, {formatNumber(r.approvedQty ?? r.requestedQty)} sacks{r.scheduledDate ? `, due ${formatDate(r.scheduledDate)}` : ''}
                      </option>
                    ))}
                  </select>
                </Field>

                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Delivery date" htmlFor="deliveryDate" required error={errors.deliveryDate}>
                    <input id="deliveryDate" type="date" max={today()} value={values.deliveryDate} onChange={set('deliveryDate')} className={inputClass(!!errors.deliveryDate)} />
                  </Field>
                  <Field label="Delivery receipt no." htmlFor="receiptNo" hint="Optional">
                    <input id="receiptNo" type="text" value={values.receiptNo} onChange={set('receiptNo')} className={inputClass()} />
                  </Field>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  {request ? (
                    <Field label="Expected quantity (sacks)" htmlFor="expected">
                      <input id="expected" type="text" value={formatNumber(expectedQty)} disabled className={inputClass()} />
                    </Field>
                  ) : (
                    <Field label="Quantity on the receipt (sacks)" htmlFor="expectedManual" required error={errors.expectedManual}>
                      <input id="expectedManual" type="number" min="1" step="1" value={values.expectedManual} onChange={set('expectedManual')} className={inputClass(!!errors.expectedManual)} />
                    </Field>
                  )}
                  <Field label="Quantity counted (sacks)" htmlFor="counted" required error={errors.counted}>
                    <input id="counted" type="number" inputMode="numeric" min="1" step="1" value={values.counted} onChange={set('counted')} className={inputClass(!!errors.counted)} />
                  </Field>
                </div>
              </div>
            </Card>

            <Card title="Inspection">
              <fieldset className="space-y-3">
                <legend className="sr-only">Inspection checks</legend>
                {CHECKS.map((check) => (
                  <label key={check.key} className="flex items-start gap-3 text-sm text-slate-700">
                    <input type="checkbox" checked={values[check.key]} onChange={toggle(check.key)} className="mt-0.5 h-4 w-4 rounded border-slate-300 text-brand-700 focus:ring-brand-600" />
                    {check.label}
                  </label>
                ))}
              </fieldset>

              <Field label="Notes" htmlFor="notes" required={effectiveDecision === 'hold' || (Number.isInteger(counted) && counted !== expectedQty)} error={errors.notes} className="mt-5">
                <textarea id="notes" rows={3} value={values.notes} onChange={set('notes')} className={inputClass(!!errors.notes)} />
              </Field>
            </Card>
          </div>

          <div className="space-y-6">
            <Card title="Decision">
              <fieldset className="space-y-3 text-sm">
                <legend className="sr-only">Decision</legend>
                <label className={`flex items-start gap-3 ${allChecked ? 'text-slate-700' : 'text-slate-400'}`}>
                  <input type="radio" name="decision" checked={effectiveDecision === 'accept'} disabled={!allChecked} onChange={() => setValues((v) => ({ ...v, decision: 'accept' }))} className="mt-0.5 h-4 w-4 border-slate-300 text-brand-700 focus:ring-brand-600" />
                  <span>
                    <span className="font-medium">Accept into inventory</span>
                    <span className="block text-slate-500">Adds the counted quantity to stock now. Requires all three checks.</span>
                  </span>
                </label>
                <label className="flex items-start gap-3 text-slate-700">
                  <input type="radio" name="decision" checked={effectiveDecision === 'hold'} onChange={() => setValues((v) => ({ ...v, decision: 'hold' }))} className="mt-0.5 h-4 w-4 border-slate-300 text-brand-700 focus:ring-brand-600" />
                  <span>
                    <span className="font-medium">Hold as a discrepancy</span>
                    <span className="block text-slate-500">Keeps the delivery out of stock until it is settled with NFA.</span>
                  </span>
                </label>
              </fieldset>

              {effectiveDecision === 'accept' && Number.isInteger(counted) && counted > room && (
                <Alert tone="warning" className="mt-4">
                  Only {formatNumber(room)} sacks fit in the warehouse. Accepting {formatNumber(counted)} sacks will be refused.
                </Alert>
              )}

              <Button type="submit" loading={busy} className="mt-5 w-full">
                Save receiving report
              </Button>
            </Card>
          </div>
        </div>
      </form>
    </>
  )
}

export default function ReceivingForm() {
  const [params] = useSearchParams()
  const { data, loading } = useLiveQuery(openRequestsQuery)

  const receivable = useMemo(() => data.filter((r) => ['approved', 'scheduled'].includes(r.status)), [data])
  const requested = params.get('requestId') || ''
  const initialRequestId = receivable.some((r) => r.id === requested) ? requested : ''

  if (loading) return <PageLoader />
  return <ReceivingFormBody key={initialRequestId} requests={receivable} initialRequestId={initialRequestId} />
}
