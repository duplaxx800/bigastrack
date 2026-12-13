import { useState } from 'react'
import Alert from '../components/common/Alert'
import Badge from '../components/common/Badge'
import Button from '../components/common/Button'
import Card from '../components/common/Card'
import DataTable from '../components/common/DataTable'
import Field from '../components/common/Field'
import { inputClass } from '../components/common/fieldStyles'
import Modal from '../components/common/Modal'
import PageHeader from '../components/common/PageHeader'
import { Database, Plus, RotateCcw } from '../components/common/icons'
import { useActor } from '../hooks/useAuth'
import useAppData from '../hooks/useAppData'
import useToast from '../hooks/useToast'
import { createArea, updateArea } from '../services/firestore/areas'
import { assertCanSeed, resetOperationalData, seedDemoData } from '../services/firestore/demo'
import { importHistoricalData } from '../services/firestore/historical'
import { saveSettings } from '../services/firestore/settings'
import { recordMovement } from '../services/firestore/stock'
import { today } from '../utils/dates'
import { formatNumber } from '../utils/format'
import { hasErrors, isPositiveInt, toInt } from '../utils/validators'

const FIELDS = [
  { key: 'capacity', label: 'Warehouse capacity (sacks)', hint: 'Most the warehouse can hold. Deliveries beyond it are refused.', min: 1 },
  { key: 'sackWeightKg', label: 'Weight of one sack (kg)', hint: 'Used to show kilogram equivalents.', min: 1 },
  { key: 'reorderPoint', label: 'Reorder point (sacks)', hint: 'Triggers a restock warning. The forecast may raise it, never lower it.', min: 0 },
  { key: 'leadTimeDays', label: 'Delivery lead time (days)', hint: 'Typical time from request to delivery.', min: 1 },
  { key: 'safetyDays', label: 'Safety stock (days of demand)', hint: 'Buffer kept for delays and demand spikes.', min: 0 },
  { key: 'coverageDays', label: 'Target cover after delivery (days)', hint: 'Days of demand a restock should add beyond lead time.', min: 1 },
  { key: 'spoilageThresholdPct', label: 'Spoilage limit (% of rice handled)', hint: 'Warns when spoilage exceeds this share.', min: 0, step: '0.1' },
]

function OperatingSettings() {
  const { settings } = useAppData()
  const toast = useToast()
  const [values, setValues] = useState(() => Object.fromEntries(FIELDS.map((f) => [f.key, String(settings[f.key])])))
  const [errors, setErrors] = useState({})
  const [busy, setBusy] = useState(false)

  const submit = async (event) => {
    event.preventDefault()
    const next = {}
    const parsed = {}
    for (const field of FIELDS) {
      const number = Number(values[field.key])
      if (values[field.key] === '' || Number.isNaN(number) || number < field.min) {
        next[field.key] = `Enter a number of ${field.min} or more.`
      } else if (field.step === undefined && !Number.isInteger(number)) {
        next[field.key] = 'Enter a whole number.'
      }
      parsed[field.key] = number
    }
    setErrors(next)
    if (hasErrors(next)) return

    setBusy(true)
    try {
      await saveSettings(parsed)
      toast.success('Settings saved.')
    } catch (error) {
      toast.error(error.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <Card title="Operating parameters" description="Drive the reorder warnings and restock suggestions.">
      <form onSubmit={submit} noValidate>
        <div className="grid gap-4 sm:grid-cols-2">
          {FIELDS.map((field) => (
            <Field key={field.key} label={field.label} htmlFor={field.key} hint={field.hint} error={errors[field.key]}>
              <input
                id={field.key}
                type="number"
                inputMode="decimal"
                min={field.min}
                step={field.step || '1'}
                value={values[field.key]}
                onChange={(e) => setValues((v) => ({ ...v, [field.key]: e.target.value }))}
                className={inputClass(!!errors[field.key])}
              />
            </Field>
          ))}
        </div>
        <div className="mt-6 flex justify-end border-t border-slate-200 pt-4">
          <Button type="submit" loading={busy}>
            Save settings
          </Button>
        </div>
      </form>
    </Card>
  )
}

function BeginningInventory() {
  const actor = useActor()
  const toast = useToast()
  const { stock } = useAppData()
  const [quantity, setQuantity] = useState('')
  const [date, setDate] = useState(today())
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const recorded = Boolean(stock?.lastMovementId)

  const submit = async (event) => {
    event.preventDefault()
    setError('')
    if (!isPositiveInt(toInt(quantity))) return setError('Enter a whole number of sacks greater than zero.')
    setBusy(true)
    try {
      await recordMovement({ type: 'opening', quantity: toInt(quantity), date, note: 'Beginning inventory' }, actor)
      toast.success('Beginning inventory recorded.')
      setQuantity('')
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <Card title="Beginning inventory" description="Warehouse stock on the day you start using BigasTrack.">
      {recorded ? (
        <p className="text-sm text-slate-600">
          Stock records have started, with {formatNumber(stock.onHand)} sacks on hand. Use a stock adjustment in the ledger to correct the count.
        </p>
      ) : (
        <form onSubmit={submit} noValidate className="space-y-4">
          {error && <Alert tone="danger">{error}</Alert>}
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Sacks in the warehouse" htmlFor="openingQty" required>
              <input id="openingQty" type="number" min="1" step="1" value={quantity} onChange={(e) => setQuantity(e.target.value)} className={inputClass()} />
            </Field>
            <Field label="As of" htmlFor="openingDate" required>
              <input id="openingDate" type="date" max={today()} value={date} onChange={(e) => setDate(e.target.value)} className={inputClass()} />
            </Field>
          </div>
          <Button type="submit" loading={busy}>
            Record beginning inventory
          </Button>
        </form>
      )}
    </Card>
  )
}

function Areas() {
  const { areas } = useAppData()
  const toast = useToast()
  const [name, setName] = useState('')
  const [error, setError] = useState('')
  const [editing, setEditing] = useState(null)
  const [busy, setBusy] = useState(false)

  const exists = (value, ignoreId) => areas.some((a) => a.id !== ignoreId && a.name.toLowerCase() === value.trim().toLowerCase())

  const add = async (event) => {
    event.preventDefault()
    setError('')
    if (!name.trim()) return setError('Enter the area name.')
    if (exists(name)) return setError('This area already exists.')
    setBusy(true)
    try {
      await createArea(name)
      setName('')
      toast.success('Area added.')
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  const toggle = async (area) => {
    try {
      await updateArea(area.id, { active: area.active === false })
    } catch (err) {
      toast.error(err.message)
    }
  }

  const rename = async (event) => {
    event.preventDefault()
    if (!editing.name.trim() || exists(editing.name, editing.id)) return setEditing((e) => ({ ...e, error: 'Enter a unique area name.' }))
    try {
      await updateArea(editing.id, { name: editing.name.trim() })
      toast.success('Area renamed.')
      setEditing(null)
    } catch (err) {
      setEditing((e) => ({ ...e, error: err.message }))
    }
  }

  return (
    <Card title="Distribution areas" description="Where rice is distributed." padded={false}>
      <form onSubmit={add} noValidate className="flex flex-wrap items-start gap-3 border-b border-slate-200 p-4">
        <div className="min-w-0 flex-1 sm:max-w-sm">
          <input type="text" value={name} onChange={(e) => setName(e.target.value)} placeholder="New area name" aria-label="New area name" className={inputClass(!!error)} />
          {error && <p className="mt-1 text-sm text-red-600">{error}</p>}
        </div>
        <Button type="submit" icon={Plus} loading={busy}>
          Add area
        </Button>
      </form>
      <DataTable
        rowKey="id"
        rows={areas}
        pageSize={10}
        emptyTitle="No areas yet"
        emptyDescription="Add barangays or sites. They appear when scheduling."
        columns={[
          { key: 'name', header: 'Area', sortable: true, className: 'font-medium text-slate-900' },
          { key: 'active', header: 'Status', render: (a) => (a.active === false ? <Badge>Inactive</Badge> : <Badge tone="success">Active</Badge>) },
          {
            key: 'actions',
            header: '',
            align: 'right',
            render: (a) => (
              <span className="inline-flex gap-1">
                <Button variant="ghost" size="sm" onClick={() => setEditing({ id: a.id, name: a.name, error: '' })}>
                  Rename
                </Button>
                <Button variant="ghost" size="sm" onClick={() => toggle(a)}>
                  {a.active === false ? 'Activate' : 'Deactivate'}
                </Button>
              </span>
            ),
          },
        ]}
      />
      <p className="border-t border-slate-100 px-4 py-3 text-sm text-slate-500">Renaming an area does not change the name on past records.</p>

      <Modal open={Boolean(editing)} title="Rename area" onClose={() => setEditing(null)} size="sm">
        {editing && (
          <form onSubmit={rename} noValidate className="space-y-4">
            <Field label="Area name" htmlFor="renameArea" error={editing.error}>
              <input id="renameArea" type="text" value={editing.name} onChange={(e) => setEditing((v) => ({ ...v, name: e.target.value, error: '' }))} className={inputClass(!!editing.error)} />
            </Field>
            <div className="flex justify-end gap-2">
              <Button variant="secondary" onClick={() => setEditing(null)}>Cancel</Button>
              <Button type="submit">Save</Button>
            </div>
          </form>
        )}
      </Modal>
    </Card>
  )
}

function DataTools() {
  const actor = useActor()
  const toast = useToast()
  const { stock, settings } = useAppData()
  const [mode, setMode] = useState(null)
  const [confirmation, setConfirmation] = useState('')
  const [progress, setProgress] = useState(0)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const close = () => {
    if (busy) return
    setMode(null)
    setConfirmation('')
    setError('')
    setProgress(0)
  }

  const run = async () => {
    setBusy(true)
    setError('')
    setProgress(0)
    try {
      if (mode === 'history') {
        assertCanSeed(stock)
        await importHistoricalData({ user: actor, onProgress: setProgress })
        toast.success('FTI 2025 records imported.')
      } else if (mode === 'seed') {
        assertCanSeed(stock)
        await seedDemoData({ capacity: settings.capacity, user: actor, onProgress: setProgress })
        toast.success('Demonstration data loaded.')
      } else {
        await resetOperationalData({ onProgress: setProgress })
        toast.success('All operating data was removed.')
      }
      setBusy(false)
      setMode(null)
      setConfirmation('')
    } catch (err) {
      setError(err.message)
      setBusy(false)
    }
  }

  const ledgerEmpty = !stock?.lastMovementId

  return (
    <Card title="Data tools" description="For demos and a clean start.">
      <div className="space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-xl text-sm">
            <p className="font-medium text-slate-900">Import FTI 2025 records</p>
            <p className="mt-1 text-slate-600">
              Loads FTI's real 2025 monthly inventory and the allocation of 27 areas. The record has no daily dates, so each month is spread over its operating days.
            </p>
            {!ledgerEmpty && <p className="mt-1 text-slate-500">Available only while the ledger is empty.</p>}
          </div>
          <Button icon={Database} disabled={!ledgerEmpty} onClick={() => setMode('history')}>
            Import 2025 records
          </Button>
        </div>

        <div className="flex flex-wrap items-start justify-between gap-4 border-t border-slate-100 pt-5">
          <div className="max-w-xl text-sm">
            <p className="font-medium text-slate-900">Load demonstration data</p>
            <p className="mt-1 text-slate-600">
              Creates about 75 days of invented deliveries, distributions and spoilage across ten areas, so the dashboard, reports and decision support can be shown. These are not FTI records.
            </p>
            {!ledgerEmpty && <p className="mt-1 text-slate-500">Available only while the ledger is empty.</p>}
          </div>
          <Button variant="secondary" icon={Database} disabled={!ledgerEmpty} onClick={() => setMode('seed')}>
            Load demonstration data
          </Button>
        </div>

        <div className="flex flex-wrap items-start justify-between gap-4 border-t border-slate-100 pt-5">
          <div className="max-w-xl text-sm">
            <p className="font-medium text-slate-900">Remove all operating data</p>
            <p className="mt-1 text-slate-600">
              Permanently deletes the stock ledger, restock requests, receiving reports, distribution schedules and daily totals, and sets stock to zero. Users, settings and your own areas are kept.
            </p>
          </div>
          <Button variant="danger" icon={RotateCcw} onClick={() => setMode('reset')}>
            Remove all data
          </Button>
        </div>
      </div>

      <Modal open={mode === 'history'} title="Import FTI 2025 records" onClose={close} size="sm">
        <div className="space-y-4 text-sm text-slate-600">
          <Alert tone="info">Monthly totals are exact. The day of each delivery and trip is estimated, and these records are marked that way.</Alert>
          <p>This writes about 1,300 records and ends at 181 sacks on hand (31 Dec 2025).</p>
          {error && <Alert tone="danger">{error}</Alert>}
          {busy && <progress className="h-2 w-full accent-brand-700" value={progress} max={1} />}
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={close} disabled={busy}>Cancel</Button>
            <Button onClick={run} loading={busy}>Import</Button>
          </div>
        </div>
      </Modal>

      <Modal open={mode === 'seed'} title="Load demonstration data" onClose={close} size="sm">
        <div className="space-y-4 text-sm text-slate-600">
          <p>This writes about 700 records and takes a few seconds. You can remove everything afterwards with Remove all data.</p>
          {error && <Alert tone="danger">{error}</Alert>}
          {busy && <progress className="h-2 w-full accent-brand-700" value={progress} max={1} />}
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={close} disabled={busy}>Cancel</Button>
            <Button onClick={run} loading={busy}>Load data</Button>
          </div>
        </div>
      </Modal>

      <Modal open={mode === 'reset'} title="Remove all operating data" onClose={close} size="sm">
        <div className="space-y-4 text-sm text-slate-600">
          <Alert tone="danger">This cannot be undone. Export any reports you need first.</Alert>
          <Field label="Type RESET to confirm" htmlFor="resetConfirm">
            <input id="resetConfirm" type="text" value={confirmation} onChange={(e) => setConfirmation(e.target.value)} autoComplete="off" className={inputClass()} />
          </Field>
          {error && <Alert tone="danger">{error}</Alert>}
          {busy && <progress className="h-2 w-full accent-brand-700" value={progress} max={1} />}
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={close} disabled={busy}>Cancel</Button>
            <Button variant="danger" onClick={run} loading={busy} disabled={confirmation !== 'RESET'}>
              Remove all data
            </Button>
          </div>
        </div>
      </Modal>
    </Card>
  )
}

export default function Settings() {
  const { loading, settingsMissing } = useAppData()

  return (
    <>
      <PageHeader title="Settings" description="Parameters, areas and starting stock." />
      {settingsMissing && (
        <Alert tone="info" className="mb-6">
          Default values are in use until you save these settings for the first time.
        </Alert>
      )}
      {!loading && (
        <div className="space-y-6">
          <OperatingSettings />
          <BeginningInventory />
          <Areas />
          <DataTools />
        </div>
      )}
    </>
  )
}
