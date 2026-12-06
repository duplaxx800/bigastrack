import { useCallback, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import Alert from '../../components/common/Alert'
import Button from '../../components/common/Button'
import Card from '../../components/common/Card'
import Field from '../../components/common/Field'
import { inputClass } from '../../components/common/fieldStyles'
import LinkButton from '../../components/common/LinkButton'
import PageHeader from '../../components/common/PageHeader'
import { PageLoader } from '../../components/common/Spinner'
import { can } from '../../constants/roles'
import { OPEN_DISTRIBUTION_STATUSES } from '../../constants/status'
import { useActor, useAuth } from '../../hooks/useAuth'
import useAllocationCheck from '../../hooks/useAllocationCheck'
import useAppData from '../../hooks/useAppData'
import { useLiveDoc } from '../../hooks/useFirestore'
import useToast from '../../hooks/useToast'
import { createDistribution, distributionRef, updateDistribution } from '../../services/firestore/distribution'
import { checkAllocations } from '../../utils/dss'
import { formatDate, today } from '../../utils/dates'
import { formatNumber } from '../../utils/format'
import { hasErrors, isPositiveInt, toInt } from '../../utils/validators'

function DistributionFormBody({ existing }) {
  const navigate = useNavigate()
  const actor = useActor()
  const toast = useToast()
  const { profile } = useAuth()
  const { activeAreas, stock } = useAppData()
  const { openRequests, openDistributions } = useAllocationCheck()

  const [values, setValues] = useState({
    areaId: existing?.areaId ?? '',
    date: existing?.date ?? today(),
    quantity: String(existing?.allocatedQty ?? ''),
    notes: existing?.notes ?? '',
  })
  const [errors, setErrors] = useState({})
  const [formError, setFormError] = useState('')
  const [busy, setBusy] = useState(false)

  const set = (field) => (event) => setValues((v) => ({ ...v, [field]: event.target.value }))
  const quantity = toInt(values.quantity)

  // Would this allocation be covered on its date, after the other open schedules?
  let projection = null
  if (stock && values.date && isPositiveInt(quantity)) {
    const others = openDistributions.filter((d) => d.id !== existing?.id)
    const candidate = { id: '__candidate__', date: values.date, allocatedQty: quantity }
    projection = checkAllocations({ onHand: stock.onHand, requests: openRequests, openDistributions: [...others, candidate] }).find((d) => d.id === '__candidate__')
  }

  const validate = () => {
    const next = {}
    if (!values.areaId) next.areaId = 'Choose a distribution area.'
    if (!values.date) next.date = 'Choose the distribution date.'
    if (!isPositiveInt(quantity)) next.quantity = 'Enter a whole number of sacks greater than zero.'
    setErrors(next)
    return !hasErrors(next)
  }

  const submit = async (event) => {
    event.preventDefault()
    setFormError('')
    if (!validate()) return

    const area = activeAreas.find((a) => a.id === values.areaId) || { name: existing?.areaName }
    const input = { areaId: values.areaId, areaName: area.name, date: values.date, allocatedQty: quantity, notes: values.notes.trim() }

    setBusy(true)
    try {
      let id = existing?.id
      if (existing) await updateDistribution(id, input, actor)
      else id = await createDistribution(input, actor)
      toast.success(existing ? 'Schedule updated.' : 'Distribution scheduled.')
      navigate(`/distribution/${id}`)
    } catch (error) {
      setFormError(error.message)
    } finally {
      setBusy(false)
    }
  }

  const areaOptions = existing && !activeAreas.some((a) => a.id === existing.areaId)
    ? [...activeAreas, { id: existing.areaId, name: existing.areaName }]
    : activeAreas

  return (
    <>
      <PageHeader
        title={existing ? `Edit ${existing.refNo}` : 'Schedule distribution'}
        backTo={existing ? `/distribution/${existing.id}` : '/distribution'}
        backLabel={existing ? 'Back to schedule' : 'Back to distribution'}
      />

      {areaOptions.length === 0 ? (
        <Alert tone="warning" title="No distribution areas yet" action={can(profile.role, 'manageSettings') && <LinkButton to="/settings" size="sm">Open settings</LinkButton>}>
          An administrator needs to add the barangays or areas in Settings before distributions can be scheduled.
        </Alert>
      ) : (
        <div className="grid gap-6 xl:grid-cols-3">
          <Card title="Schedule details" className="xl:col-span-2">
            <form onSubmit={submit} noValidate className="space-y-4">
              {formError && <Alert tone="danger">{formError}</Alert>}

              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Area" htmlFor="areaId" required error={errors.areaId}>
                  <select id="areaId" value={values.areaId} onChange={set('areaId')} className={inputClass(!!errors.areaId)}>
                    <option value="">Select an area</option>
                    {areaOptions.map((area) => (
                      <option key={area.id} value={area.id}>
                        {area.name}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label="Distribution date" htmlFor="date" required error={errors.date}>
                  <input id="date" type="date" value={values.date} onChange={set('date')} className={inputClass(!!errors.date)} />
                </Field>
              </div>

              <Field label="Allocated quantity (sacks)" htmlFor="quantity" required error={errors.quantity}>
                <input id="quantity" type="number" inputMode="numeric" min="1" step="1" value={values.quantity} onChange={set('quantity')} className={inputClass(!!errors.quantity)} />
              </Field>
              <Field label="Notes" htmlFor="notes">
                <textarea id="notes" rows={3} value={values.notes} onChange={set('notes')} className={inputClass()} />
              </Field>

              <div className="flex justify-end gap-2 border-t border-slate-200 pt-4">
                <Button variant="secondary" onClick={() => navigate(-1)} disabled={busy}>
                  Cancel
                </Button>
                <Button type="submit" loading={busy}>
                  {existing ? 'Save changes' : 'Schedule distribution'}
                </Button>
              </div>
            </form>
          </Card>

          <Card title="Stock check">
            <dl className="space-y-3 text-sm">
              <div className="flex justify-between gap-4">
                <dt className="text-slate-600">Stock on hand today</dt>
                <dd className="font-medium tabular-nums">{formatNumber(stock?.onHand ?? 0)} sacks</dd>
              </div>
              {projection ? (
                <div className="flex justify-between gap-4">
                  <dt className="text-slate-600">Expected after {formatDate(values.date)}</dt>
                  <dd className={`font-medium tabular-nums ${projection.shortBy > 0 ? 'text-amber-700' : ''}`}>{formatNumber(Math.max(projection.availableAfter, 0))} sacks</dd>
                </div>
              ) : (
                <p className="text-slate-500">Enter a date and quantity to check the stock.</p>
              )}
            </dl>
            {projection && projection.shortBy > 0 && (
              <Alert tone="warning" className="mt-4">
                Short by {formatNumber(projection.shortBy)} sacks once the other open schedules and the deliveries due by this date are counted. Reduce the allocation, move the date, or request more rice.
              </Alert>
            )}
            {projection && projection.shortBy === 0 && (
              <Alert tone="success" className="mt-4">
                Stock covers this allocation.
              </Alert>
            )}
            <p className="mt-4 text-sm text-slate-500">The check counts other open schedules and deliveries with a scheduled date. It does not block saving.</p>
          </Card>
        </div>
      )}
    </>
  )
}

function EditLoader({ id }) {
  const buildRef = useCallback(() => distributionRef(id), [id])
  const { data, loading } = useLiveDoc(buildRef)

  if (loading) return <PageLoader />
  if (!data) return <Alert tone="danger">This schedule could not be found.</Alert>
  if (!OPEN_DISTRIBUTION_STATUSES.includes(data.status)) {
    return <Alert tone="warning">Completed or cancelled schedules cannot be edited.</Alert>
  }
  return <DistributionFormBody key={id} existing={data} />
}

export default function DistributionForm() {
  const { id } = useParams()
  return id ? <EditLoader id={id} /> : <DistributionFormBody />
}
