import { useState } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { sendPasswordResetEmail, signInWithEmailAndPassword } from 'firebase/auth'
import logo from '../assets/bigastrack_logo.png'
import Alert from '../components/common/Alert'
import Button from '../components/common/Button'
import Field from '../components/common/Field'
import { inputClass } from '../components/common/fieldStyles'
import { useAuth } from '../hooks/useAuth'
import { auth } from '../services/firebase'
import { isValidEmail } from '../utils/validators'

const ERROR_MESSAGES = {
  'auth/invalid-credential': 'Incorrect email or password.',
  'auth/invalid-email': 'Enter a valid email address.',
  'auth/too-many-requests': 'Too many attempts. Wait a few minutes and try again.',
  'auth/network-request-failed': 'Network error. Check your connection and try again.',
}

export default function Login() {
  const { user, loading, authError, clearAuthError } = useAuth()
  const location = useLocation()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [submitting, setSubmitting] = useState(false)

  if (!loading && user) {
    return <Navigate to={location.state?.from?.pathname || '/'} replace />
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    setError('')
    setNotice('')
    clearAuthError()

    if (!email.trim() || !password) {
      setError('Enter your email and password.')
      return
    }

    setSubmitting(true)
    try {
      await signInWithEmailAndPassword(auth, email.trim(), password)
    } catch (err) {
      setError(ERROR_MESSAGES[err.code] || 'Sign in failed. Please try again.')
    } finally {
      setSubmitting(false)
    }
  }

  const handleReset = async () => {
    setError('')
    setNotice('')
    clearAuthError()
    if (!isValidEmail(email.trim())) {
      setError('Enter your email address above, then choose "Forgot password".')
      return
    }
    try {
      await sendPasswordResetEmail(auth, email.trim())
      setNotice('If an account exists for that email, a reset link has been sent.')
    } catch (err) {
      setError(ERROR_MESSAGES[err.code] || 'Could not send the reset email. Try again later.')
    }
  }

  const message = error || authError

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4">
      <div className="w-full max-w-sm">
        <div className="mb-6 text-center">
          <img src={logo} alt="BigasTrack logo" className="mx-auto mb-3 h-14 w-14" />
          <h1 className="text-xl font-semibold text-slate-900">
            Bigas<span className="text-brand-700">Track</span>
          </h1>
          <p className="mt-1 text-sm text-slate-500">Supply, inventory and distribution monitoring</p>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-6">
          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            <Field label="Email" htmlFor="email">
              <input
                id="email"
                type="email"
                autoComplete="username"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                className={inputClass()}
              />
            </Field>
            <Field label="Password" htmlFor="password">
              <input
                id="password"
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                className={inputClass()}
              />
            </Field>

            {message && <Alert tone="danger">{message}</Alert>}
            {notice && <Alert tone="success">{notice}</Alert>}

            <Button type="submit" loading={submitting} className="w-full">
              {submitting ? 'Signing in' : 'Sign in'}
            </Button>
          </form>

          <button type="button" onClick={handleReset} className="mt-4 w-full text-center text-sm text-brand-700 hover:text-brand-800 hover:underline">
            Forgot password
          </button>
        </div>
      </div>
    </div>
  )
}
