import { Link } from 'react-router-dom'
import { buttonClasses } from './buttonStyles'

export default function LinkButton({ to, state, variant = 'secondary', size = 'md', icon: Icon, className = '', children }) {
  return (
    <Link to={to} state={state} className={buttonClasses({ variant, size, className })}>
      {Icon && <Icon className="h-4 w-4" aria-hidden="true" />}
      {children}
    </Link>
  )
}
