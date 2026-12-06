import { LoaderCircle } from './icons'

export default function Spinner({ className = 'h-5 w-5' }) {
  return <LoaderCircle className={`animate-spin text-brand-700 ${className}`} aria-label="Loading" />
}

export function PageLoader() {
  return (
    <div className="flex min-h-[40vh] items-center justify-center">
      <Spinner className="h-7 w-7" />
    </div>
  )
}
