import { useEffect, useState } from 'react'
import { Outlet } from 'react-router-dom'
import { DataProvider } from '../../context/DataProvider'
import useAppData from '../../hooks/useAppData'
import useViewDate from '../../hooks/useViewDate'
import { formatDate } from '../../utils/dates'
import Alert from '../common/Alert'
import Sidebar from './Sidebar'
import Topbar from './Topbar'

function SetupNotice() {
  const { error, settingsMissing } = useAppData()

  if (error) {
    return (
      <Alert tone="danger" title="The system data could not be loaded" className="mb-6">
        {error.code === 'permission-denied'
          ? 'Access was denied. Make sure the Firestore security rules from the project have been published, and that your account profile is active.'
          : 'Check your internet connection and refresh the page.'}
      </Alert>
    )
  }
  if (settingsMissing) {
    return (
      <Alert tone="warning" title="The system has not been set up yet" className="mb-6">
        An administrator needs to sign in once to finish the initial setup.
      </Alert>
    )
  }
  return null
}

function ViewDateNotice() {
  const { viewDate, isPast, setViewDate } = useViewDate()
  if (!isPast) return null
  return (
    <Alert tone="info" className="mb-6">
      Viewing records as of {formatDate(viewDate)}. The dashboard, charts, analysis and report periods follow this date.{' '}
      <button type="button" onClick={() => setViewDate('')} className="font-medium underline">
        Back to today
      </button>
    </Alert>
  )
}

function Shell() {
  const [menuOpen, setMenuOpen] = useState(false)

  useEffect(() => {
    if (!menuOpen) return undefined
    const onKey = (event) => event.key === 'Escape' && setMenuOpen(false)
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [menuOpen])

  return (
    <div className="min-h-screen lg:pl-64">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 border-r border-slate-200 lg:block">
        <Sidebar />
      </aside>

      {menuOpen && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-slate-900/40" onClick={() => setMenuOpen(false)} aria-hidden="true" />
          <aside className="absolute inset-y-0 left-0 w-64 border-r border-slate-200 bg-white">
            <Sidebar onNavigate={() => setMenuOpen(false)} />
          </aside>
        </div>
      )}

      <Topbar onMenu={() => setMenuOpen(true)} />
      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
        <SetupNotice />
        <ViewDateNotice />
        <Outlet />
      </main>
    </div>
  )
}

export default function AppLayout() {
  return (
    <DataProvider>
      <Shell />
    </DataProvider>
  )
}
