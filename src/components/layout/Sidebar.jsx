import { NavLink } from 'react-router-dom'
import logo from '../../assets/bigastrack_logo.png'
import { useAuth } from '../../hooks/useAuth'
import { NAV_GROUPS } from './navigation'

export default function Sidebar({ onNavigate }) {
  const { profile } = useAuth()
  const groups = NAV_GROUPS.filter((group) => !group.roles || group.roles.includes(profile.role))

  return (
    <div className="flex h-full flex-col bg-white">
      <div className="flex items-center gap-3 border-b border-slate-200 px-5 py-4">
        <img src={logo} alt="" className="h-9 w-9" />
        <div className="leading-tight">
          <p className="font-semibold text-slate-900">
            Bigas<span className="text-brand-700">Track</span>
          </p>
          <p className="text-xs text-slate-500">Food Terminal Inc.</p>
        </div>
      </div>

      <nav aria-label="Main" className="flex-1 space-y-6 overflow-y-auto px-3 py-5">
        {groups.map((group) => (
          <div key={group.label}>
            <p className="px-2 pb-1.5 text-xs font-medium text-slate-400">{group.label}</p>
            <ul className="space-y-0.5">
              {group.items.map(({ to, label, icon: Icon, end }) => (
                <li key={to}>
                  <NavLink
                    to={to}
                    end={end}
                    onClick={onNavigate}
                    className={({ isActive }) =>
                      `flex items-center gap-3 rounded-md px-2.5 py-2.5 text-sm lg:py-2 transition-colors focus-visible:outline-2 focus-visible:outline-brand-600 ${
                        isActive ? 'bg-brand-50 font-medium text-brand-800' : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                      }`
                    }
                  >
                    <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                    {label}
                  </NavLink>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </nav>
    </div>
  )
}
