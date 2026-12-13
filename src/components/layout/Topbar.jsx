import { Link } from 'react-router-dom'
import logo from '../../assets/bigastrack_logo.png'
import { ROLE_LABELS } from '../../constants/roles'
import { useAuth } from '../../hooks/useAuth'
import useAppData from '../../hooks/useAppData'
import { formatNumber } from '../../utils/format'
import Badge from '../common/Badge'
import Button from '../common/Button'
import { LogOut, Menu } from '../common/icons'
import ViewDatePicker from './ViewDatePicker'

function StockChip() {
  const { stock, settings, loading } = useAppData()
  if (loading || !stock || stock.missing) return null
  const empty = stock.onHand <= 0
  const low = stock.onHand <= settings.reorderPoint
  return (
    <Link to="/decision-support" className="hidden md:block" aria-label="Open decision support">
      <Badge tone={empty ? 'danger' : low ? 'warning' : 'neutral'}>{formatNumber(stock.onHand)} sacks on hand</Badge>
    </Link>
  )
}

export default function Topbar({ onMenu }) {
  const { profile, logout } = useAuth()

  return (
    <header className="sticky top-0 z-20 flex h-14 items-center justify-between gap-3 border-b border-slate-200 bg-white px-4 sm:px-6 lg:px-8">
      <div className="flex min-w-0 items-center gap-1 lg:hidden">
        <button type="button" onClick={onMenu} aria-label="Open navigation" className="-ml-2 rounded-md p-2.5 text-slate-600 hover:bg-slate-100">
          <Menu className="h-5 w-5" aria-hidden="true" />
        </button>
        <Link to="/" className="flex items-center gap-2">
          <img src={logo} alt="" className="h-7 w-7" />
          <span className="font-semibold text-slate-900">
            Bigas<span className="text-brand-700">Track</span>
          </span>
        </Link>
      </div>
      <div className="hidden lg:block" />

      <div className="flex shrink-0 items-center gap-3 sm:gap-4">
        <ViewDatePicker />
        <StockChip />
        <div className="hidden text-right leading-tight sm:block">
          <p className="text-sm font-medium text-slate-900">{profile.name}</p>
          <p className="text-xs text-slate-500">{ROLE_LABELS[profile.role]}</p>
        </div>
        <span
          className="flex h-8 w-8 items-center justify-center rounded-full bg-brand-50 text-sm font-medium text-brand-800 sm:hidden"
          aria-label={`${profile.name}, ${ROLE_LABELS[profile.role]}`}
        >
          {profile.name?.trim().charAt(0).toUpperCase()}
        </span>
        <Button variant="secondary" size="sm" icon={LogOut} onClick={logout} aria-label="Sign out">
          <span className="hidden sm:inline">Sign out</span>
        </Button>
      </div>
    </header>
  )
}
