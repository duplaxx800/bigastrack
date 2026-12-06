import EmptyState from '../components/common/EmptyState'
import LinkButton from '../components/common/LinkButton'

export default function NotFound() {
  return (
    <EmptyState
      title="Page not found"
      description="The page you are looking for does not exist or has moved."
      action={<LinkButton to="/">Go to dashboard</LinkButton>}
    />
  )
}
