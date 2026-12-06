import EmptyState from '../components/common/EmptyState'
import LinkButton from '../components/common/LinkButton'

export default function NotFound() {
  return (
    <EmptyState
      title="Page not found"
      description="This page does not exist."
      action={<LinkButton to="/">Go to dashboard</LinkButton>}
    />
  )
}
