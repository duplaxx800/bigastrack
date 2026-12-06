import { CircleAlert, CircleCheck, Info, TriangleAlert } from '../common/icons'
import LinkButton from '../common/LinkButton'

const SEVERITY = {
  critical: { icon: CircleAlert, className: 'text-red-600' },
  warning: { icon: TriangleAlert, className: 'text-amber-600' },
  info: { icon: Info, className: 'text-sky-600' },
  success: { icon: CircleCheck, className: 'text-brand-600' },
}

export default function RecommendationList({ items, limit }) {
  const visible = limit ? items.slice(0, limit) : items

  return (
    <ul className="divide-y divide-slate-100">
      {visible.map((item) => {
        const { icon: Icon, className } = SEVERITY[item.severity]
        return (
          <li key={item.id} className="flex gap-3 py-4 first:pt-0 last:pb-0">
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
