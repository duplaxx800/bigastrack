import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { PageLoader } from '../components/common/Spinner'
import { useAuth } from '../hooks/useAuth'

// <Route element={<ProtectedRoute />}> for any signed-in user,
// <ProtectedRoute allowedRoles={['admin']} /> to limit a branch to some roles.
export default function ProtectedRoute({ allowedRoles }) {
  const { user, profile, loading } = useAuth()
  const location = useLocation()

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50">
        <PageLoader />
      </div>
    )
  }

  if (!user) return <Navigate to="/login" replace state={{ from: location }} />
  if (allowedRoles && !allowedRoles.includes(profile.role)) return <Navigate to="/" replace />

  return <Outlet />
}
