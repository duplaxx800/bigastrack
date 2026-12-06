import { Link } from 'react-router-dom'
import { ROLE_LABELS } from '../../constants/roles'
import { useAuth } from '../../hooks/useAuth'
import useAppData from '../../hooks/useAppData'
import { formatNumber } from '../../utils/format'
import Badge from '../common/Badge'
import Button from '../common/Button'
import { LogOut, Menu } from '../common/icons'

function StockChip() {
  const { stock, settings, loading } = useAppData()
  if (loading || !stock || stock.missing) return null
  const critical = stock.onHand <= 0
  const low = stock.onHand <= settings.reorderPoint
  return (
    <Link to="/decision-support" className="hidden sm:block" aria-label="Open decision support">
      <Badge tone={critical ? 'danger' : low ? 'warning' : 'success'}>
        {formatNumber(stock.onHand)} sacks on hand{critical ? '' : low ? ', low' : ''}
      </Badge>
    </Link>
  )
}

export default function Topbar({ onMenu }) {
  const { profile, logout } = useAuth()

  return (
    <header className="sticky top-0 z-20 flex h-14 items-center justify-between border-b border-slate-200 bg-white px-4 sm:px-6 lg:px-8">
      <button
        type="button"
        onClick={onMenu}
        aria-label="Open navigation"
        className="-ml-1 rounded-md p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
      >
        <Menu className="h-5 w-5" aria-hidden="true" />
      </button>
      <div className="hidden lg:block" />

      <div className="flex items-center gap-4">
        <StockChip />
        <div className="text-right leading-tight">
          <p className="text-sm font-medium text-slate-900">{profile.name}</p>
          <p className="text-xs text-slate-500">{ROLE_LABELS[profile.role]}</p>
        </div>
        <Button variant="secondary" size="sm" icon={LogOut} onClick={logout}>
          Sign out
        </Button>
      </div>
    </header>
  )
}
