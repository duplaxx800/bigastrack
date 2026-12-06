import { useMemo, useState } from 'react'
import Alert from '../components/common/Alert'
import Badge from '../components/common/Badge'
import Button from '../components/common/Button'
import Card from '../components/common/Card'
import DataTable from '../components/common/DataTable'
import Field from '../components/common/Field'
import { inputClass } from '../components/common/fieldStyles'
import Modal from '../components/common/Modal'
import PageHeader from '../components/common/PageHeader'
import SearchInput from '../components/common/SearchInput'
import { KeyRound, Pencil, UserPlus } from '../components/common/icons'
import { ROLE_LABELS, ROLES } from '../constants/roles'
import { useAuth } from '../hooks/useAuth'
import { useLiveQuery } from '../hooks/useFirestore'
import useToast from '../hooks/useToast'
import { createStaffAccount, sendPasswordReset, updateStaffProfile, usersQuery } from '../services/firestore/users'
import { isValidEmail } from '../utils/validators'

const AUTH_ERRORS = {
  'auth/email-already-in-use': 'An account with this email already exists.',
  'auth/invalid-email': 'Enter a valid email address.',
  'auth/weak-password': 'The password must be at least 8 characters.',
  'auth/operation-not-allowed': 'Email and password sign-in is turned off in Firebase Authentication.',
}

function RoleSelect({ id, value, onChange }) {
  return (
    <select id={id} value={value} onChange={onChange} className={inputClass()}>
      {Object.values(ROLES).map((role) => (
        <option key={role} value={role}>
          {ROLE_LABELS[role]}
        </option>
      ))}
    </select>
  )
}

function AddUserForm({ onDone, onClose }) {
  const toast = useToast()
  const [values, setValues] = useState({ name: '', email: '', password: '', role: ROLES.INVENTORY })
  const [errors, setErrors] = useState({})
  const [formError, setFormError] = useState('')
  const [busy, setBusy] = useState(false)
  const set = (field) => (event) => setValues((v) => ({ ...v, [field]: event.target.value }))

  const submit = async (event) => {
    event.preventDefault()
    setFormError('')
    const next = {}
    if (!values.name.trim()) next.name = 'Enter the full name.'
    if (!isValidEmail(values.email.trim())) next.email = 'Enter a valid email address.'
    if (values.password.length < 8) next.password = 'Use at least 8 characters.'
    setErrors(next)
    if (Object.keys(next).length) return

    setBusy(true)
    try {
      await createStaffAccount({ name: values.name.trim(), email: values.email.trim(), password: values.password, role: values.role })
      toast.success('Account created.')
      onDone()
    } catch (error) {
      setFormError(AUTH_ERRORS[error.code] || error.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      {formError && <Alert tone="danger">{formError}</Alert>}
      <Field label="Full name" htmlFor="name" required error={errors.name}>
        <input id="name" type="text" value={values.name} onChange={set('name')} className={inputClass(!!errors.name)} />
      </Field>
      <Field label="Email" htmlFor="email" required error={errors.email}>
        <input id="email" type="email" autoComplete="off" value={values.email} onChange={set('email')} className={inputClass(!!errors.email)} />
      </Field>
      <Field label="Temporary password" htmlFor="password" required error={errors.password} hint="Share it with the staff member, who can change it with Forgot password on the sign-in page.">
        <input id="password" type="text" autoComplete="off" value={values.password} onChange={set('password')} className={inputClass(!!errors.password)} />
      </Field>
      <Field label="Role" htmlFor="role">
        <RoleSelect id="role" value={values.role} onChange={set('role')} />
      </Field>
      <div className="flex justify-end gap-2">
        <Button variant="secondary" onClick={onClose} disabled={busy}>Cancel</Button>
        <Button type="submit" loading={busy}>Create account</Button>
      </div>
    </form>
  )
}

function EditUserForm({ target, isSelf, onDone, onClose }) {
  const toast = useToast()
  const [values, setValues] = useState({ name: target.name, role: target.role, active: target.active !== false })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const submit = async (event) => {
    event.preventDefault()
    if (!values.name.trim()) return setError('Enter the full name.')
    setBusy(true)
    setError('')
    try {
      await updateStaffProfile(target.id, { name: values.name.trim(), role: values.role, active: values.active })
      toast.success('Account updated.')
      onDone()
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  const sendReset = async () => {
    try {
      await sendPasswordReset(target.email)
      toast.success(`Password reset email sent to ${target.email}.`)
    } catch (err) {
      setError(err.message)
    }
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      {error && <Alert tone="danger">{error}</Alert>}
      <Field label="Full name" htmlFor="editName" required>
        <input id="editName" type="text" value={values.name} onChange={(e) => setValues((v) => ({ ...v, name: e.target.value }))} className={inputClass()} />
      </Field>
      <Field label="Email" htmlFor="editEmail">
        <input id="editEmail" type="text" value={target.email} disabled className={inputClass()} />
      </Field>
      <Field label="Role" htmlFor="editRole" hint={isSelf ? 'You cannot change your own role.' : undefined}>
        <select id="editRole" value={values.role} disabled={isSelf} onChange={(e) => setValues((v) => ({ ...v, role: e.target.value }))} className={inputClass()}>
          {Object.values(ROLES).map((role) => (
            <option key={role} value={role}>{ROLE_LABELS[role]}</option>
          ))}
        </select>
      </Field>
      <label className={`flex items-start gap-3 text-sm ${isSelf ? 'text-slate-400' : 'text-slate-700'}`}>
        <input type="checkbox" checked={values.active} disabled={isSelf} onChange={(e) => setValues((v) => ({ ...v, active: e.target.checked }))} className="mt-0.5 h-4 w-4 rounded border-slate-300 text-brand-700 focus:ring-brand-600" />
        <span>
          Account is active
          <span className="block text-slate-500">Inactive accounts cannot sign in. Their records are kept.</span>
        </span>
      </label>
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-4">
        <Button variant="ghost" icon={KeyRound} onClick={sendReset}>
          Send password reset
        </Button>
        <div className="flex gap-2">
          <Button variant="secondary" onClick={onClose} disabled={busy}>Cancel</Button>
          <Button type="submit" loading={busy}>Save changes</Button>
        </div>
      </div>
    </form>
  )
}

export default function Users() {
  const { user } = useAuth()
  const { data, loading, error } = useLiveQuery(usersQuery)
  const [search, setSearch] = useState('')
  const [modal, setModal] = useState(null)

  const rows = useMemo(() => {
    const term = search.trim().toLowerCase()
    return term ? data.filter((u) => [u.name, u.email].some((v) => v?.toLowerCase().includes(term))) : data
  }, [data, search])

  const close = () => setModal(null)

  return (
    <>
      <PageHeader
        title="Users"
        description="Staff accounts and what each role can do."
        actions={
          <Button icon={UserPlus} onClick={() => setModal({ type: 'add' })}>
            Add user
          </Button>
        }
      />

      {error && (
        <Alert tone="danger" title="Users could not be loaded" className="mb-4">
          {error.message}
        </Alert>
      )}

      <Card padded={false}>
        <div className="border-b border-slate-200 p-4">
          <SearchInput value={search} onChange={setSearch} placeholder="Search name or email" className="w-full sm:w-72" />
        </div>
        <DataTable
          rowKey="id"
          rows={rows}
          loading={loading}
          emptyTitle="No users found"
          columns={[
            { key: 'name', header: 'Name', sortable: true, className: 'font-medium text-slate-900' },
            { key: 'email', header: 'Email' },
            { key: 'role', header: 'Role', render: (u) => ROLE_LABELS[u.role] || u.role },
            { key: 'active', header: 'Status', render: (u) => (u.active === false ? <Badge>Inactive</Badge> : <Badge tone="success">Active</Badge>) },
            {
              key: 'actions',
              header: '',
              align: 'right',
              render: (u) => (
                <Button variant="ghost" size="sm" icon={Pencil} onClick={() => setModal({ type: 'edit', target: u })}>
                  Edit
                </Button>
              ),
            },
          ]}
        />
      </Card>

      <Card title="Role permissions" className="mt-6">
        <dl className="grid gap-4 text-sm sm:grid-cols-3">
          <div>
            <dt className="font-medium text-slate-900">Administrator</dt>
            <dd className="mt-1 text-slate-600">Full access, including users, settings, areas and the beginning inventory.</dd>
          </div>
          <div>
            <dt className="font-medium text-slate-900">Inventory staff</dt>
            <dd className="mt-1 text-slate-600">Restock requests, receiving deliveries, spoilage, allocations and adjustments. Can view distribution and reports.</dd>
          </div>
          <div>
            <dt className="font-medium text-slate-900">Distribution staff</dt>
            <dd className="mt-1 text-slate-600">Schedules distributions and records the rice released. Can view supply, inventory and reports.</dd>
          </div>
        </dl>
      </Card>

      <Modal open={modal?.type === 'add'} title="Add user" onClose={close}>
        <AddUserForm onClose={close} onDone={close} />
      </Modal>
      <Modal open={modal?.type === 'edit'} title="Edit user" onClose={close}>
        {modal?.type === 'edit' && <EditUserForm target={modal.target} isSelf={modal.target.id === user.uid} onClose={close} onDone={close} />}
      </Modal>
    </>
  )
}
