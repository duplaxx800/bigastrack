import { CircleAlert, CircleCheck, Info, TriangleAlert } from '../common/icons'
import LinkButton from '../common/LinkButton'

const SEVERITY = {
  critical: { icon: CircleAlert, className: 'text-red-600', row: 'border-red-200 bg-red-50' },
  warning: { icon: TriangleAlert, className: 'text-amber-600', row: 'border-amber-200 bg-amber-50' },
  info: { icon: Info, className: 'text-sky-600', row: 'border-sky-200 bg-sky-50' },
  success: { icon: CircleCheck, className: 'text-brand-600', row: 'border-emerald-200 bg-emerald-50' },
}

export default function RecommendationList({ items, limit }) {
  const visible = limit ? items.slice(0, limit) : items

  return (
    <ul className="space-y-3">
      {visible.map((item) => {
        const { icon: Icon, className, row } = SEVERITY[item.severity]
        return (
          <li key={item.id} className={`flex gap-3 rounded-md border p-3.5 ${row}`}>
            <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${className}`} aria-hidden="true" />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium text-slate-900">{item.title}</p>
              <p className="mt-0.5 text-sm text-slate-600">{item.detail}</p>
              {item.action && (
                <div className="mt-2">
                  <LinkButton to={item.action.to} state={item.action.state} size="sm">
                    {item.action.label}
                  </LinkButton>
                </div>
              )}
            </div>
          </li>
        )
      })}
    </ul>
  )
}
