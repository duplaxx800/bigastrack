import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import Alert from '../../components/common/Alert'
import Button from '../../components/common/Button'
import Card from '../../components/common/Card'
import Field from '../../components/common/Field'
import { inputClass } from '../../components/common/fieldStyles'
import PageHeader from '../../components/common/PageHeader'
import { SPOILAGE_CAUSES } from '../../constants/status'
import { useActor } from '../../hooks/useAuth'
import useAppData from '../../hooks/useAppData'
import useToast from '../../hooks/useToast'
import { recordMovement } from '../../services/firestore/stock'
import { today } from '../../utils/dates'
import { formatNumber } from '../../utils/format'
import { hasErrors, isPositiveInt, toInt } from '../../utils/validators'

const TYPES = {
  spoilage: { label: 'Spoilage', hint: 'Rice that is no longer fit for distribution.' },
  allocation: { label: 'Other allocation', hint: 'Rice released for a purpose outside the regular distribution schedule.' },
  adjustment: { label: 'Stock adjustment', hint: 'Corrects the ledger after a physical count.' },
}

export default function RecordMovement() {
  const navigate = useNavigate()
  const actor = useActor()
  const toast = useToast()
  const { stock } = useAppData()

  const [values, setValues] = useState({
    type: 'spoilage',
    quantity: '',
    date: today(),
    cause: SPOILAGE_CAUSES[0],
    recipient: '',
    direction: 'decrease',
    reason: '',
    notes: '',
  })
  const [errors, setErrors] = useState({})
  const [formError, setFormError] = useState('')
  const [busy, setBusy] = useState(false)

  const set = (field) => (event) => setValues((v) => ({ ...v, [field]: event.target.value }))
  const onHand = stock?.onHand ?? 0

  const validate = () => {
    const next = {}
    if (!isPositiveInt(toInt(values.quantity))) next.quantity = 'Enter a whole number of sacks greater than zero.'
    if (!values.date) next.date = 'Choose the date.'
    else if (values.date > today()) next.date = 'The date cannot be in the future.'
    if (values.type === 'allocation' && !values.recipient.trim()) next.recipient = 'State who the rice was allocated to.'
    if (values.type === 'adjustment' && !values.reason.trim()) next.reason = 'Explain the reason for the adjustment.'
    setErrors(next)
    return !hasErrors(next)
  }

  const submit = async (event) => {
    event.preventDefault()
    setFormError('')
    if (!validate()) return

    const reasonByType = {
      spoilage: values.cause,
      allocation: values.recipient.trim(),
      adjustment: values.reason.trim(),
    }

    setBusy(true)
    try {
      await recordMovement(
        {
          type: values.type,
          quantity: toInt(values.quantity),
          date: values.date,
          direction: values.direction,
          reason: reasonByType[values.type],
          note: values.notes.trim(),
        },
        actor,
      )
      toast.success('Movement recorded.')
      navigate('/inventory')
    } catch (error) {
      setFormError(error.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <PageHeader title="Record movement" description="Deliveries and distributions are recorded from their own pages." backTo="/inventory" backLabel="Back to ledger" />

      <Card className="max-w-2xl">
        <form onSubmit={submit} noValidate className="space-y-4">
          {formError && <Alert tone="danger">{formError}</Alert>}

          <Field label="Type" htmlFor="type" hint={TYPES[values.type].hint}>
            <select id="type" value={values.type} onChange={set('type')} className={inputClass()}>
              {Object.entries(TYPES).map(([value, entry]) => (
                <option key={value} value={value}>
                  {entry.label}
                </option>
              ))}
            </select>
          </Field>

          {values.type === 'adjustment' && (
            <Field label="Direction" htmlFor="direction">
              <select id="direction" value={values.direction} onChange={set('direction')} className={inputClass()}>
                <option value="decrease">Decrease stock (count is lower than the ledger)</option>
                <option value="increase">Increase stock (count is higher than the ledger)</option>
              </select>
            </Field>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Quantity (sacks)" htmlFor="quantity" required error={errors.quantity} hint={`Stock on hand: ${formatNumber(onHand)} sacks`}>
              <input id="quantity" type="number" inputMode="numeric" min="1" step="1" value={values.quantity} onChange={set('quantity')} className={inputClass(!!errors.quantity)} />
            </Field>
            <Field label="Date" htmlFor="date" required error={errors.date}>
              <input id="date" type="date" max={today()} value={values.date} onChange={set('date')} className={inputClass(!!errors.date)} />
            </Field>
          </div>

          {values.type === 'spoilage' && (
            <Field label="Cause" htmlFor="cause">
              <select id="cause" value={values.cause} onChange={set('cause')} className={inputClass()}>
                {SPOILAGE_CAUSES.map((cause) => (
                  <option key={cause}>{cause}</option>
                ))}
              </select>
            </Field>
          )}
          {values.type === 'allocation' && (
            <Field label="Allocated to" htmlFor="recipient" required error={errors.recipient} hint="For example, an LGU relief operation or a feeding program.">
              <input id="recipient" type="text" value={values.recipient} onChange={set('recipient')} className={inputClass(!!errors.recipient)} />
            </Field>
          )}
          {values.type === 'adjustment' && (
            <Field label="Reason" htmlFor="reason" required error={errors.reason} hint="For example, variance found during the monthly physical count.">
              <input id="reason" type="text" value={values.reason} onChange={set('reason')} className={inputClass(!!errors.reason)} />
            </Field>
          )}

          <Field label="Notes" htmlFor="notes">
            <textarea id="notes" rows={3} value={values.notes} onChange={set('notes')} className={inputClass()} />
          </Field>

          <div className="flex justify-end gap-2 border-t border-slate-200 pt-4">
            <Button variant="secondary" onClick={() => navigate('/inventory')} disabled={busy}>
              Cancel
            </Button>
            <Button type="submit" loading={busy}>
              Record movement
            </Button>
          </div>
        </form>
      </Card>
    </>
  )
}
