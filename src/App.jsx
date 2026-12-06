import { lazy, Suspense } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import AppLayout from './components/layout/AppLayout'
import { PageLoader } from './components/common/Spinner'
import { ROLES } from './constants/roles'
import ProtectedRoute from './routes/ProtectedRoute'
import Login from './pages/Login'
import NotFound from './pages/NotFound'

const Dashboard = lazy(() => import('./pages/Dashboard'))
const DecisionSupport = lazy(() => import('./pages/DecisionSupport'))
const Reports = lazy(() => import('./pages/Reports'))
const RestockList = lazy(() => import('./pages/supply/RestockList'))
const RestockForm = lazy(() => import('./pages/supply/RestockForm'))
const RestockDetail = lazy(() => import('./pages/supply/RestockDetail'))
const StockLedger = lazy(() => import('./pages/inventory/StockLedger'))
const RecordMovement = lazy(() => import('./pages/inventory/RecordMovement'))
const ReceivingList = lazy(() => import('./pages/inventory/ReceivingList'))
const ReceivingForm = lazy(() => import('./pages/inventory/ReceivingForm'))
const ReceivingDetail = lazy(() => import('./pages/inventory/ReceivingDetail'))
const DistributionList = lazy(() => import('./pages/distribution/DistributionList'))
const DistributionForm = lazy(() => import('./pages/distribution/DistributionForm'))
const DistributionDetail = lazy(() => import('./pages/distribution/DistributionDetail'))
const Users = lazy(() => import('./pages/Users'))
const Settings = lazy(() => import('./pages/Settings'))

const { ADMIN, INVENTORY, DISTRIBUTION } = ROLES

export default function App() {
  return (
    <Suspense fallback={<PageLoader />}>
      <Routes>
        <Route path="/login" element={<Login />} />

        <Route element={<ProtectedRoute />}>
          <Route element={<AppLayout />}>
            <Route index element={<Dashboard />} />
            <Route path="decision-support" element={<DecisionSupport />} />
            <Route path="reports" element={<Reports />} />

            <Route path="supply" element={<RestockList />} />
            <Route path="supply/:id" element={<RestockDetail />} />
            <Route element={<ProtectedRoute allowedRoles={[ADMIN, INVENTORY]} />}>
              <Route path="supply/new" element={<RestockForm />} />
              <Route path="supply/:id/edit" element={<RestockForm />} />
              <Route path="inventory/record" element={<RecordMovement />} />
              <Route path="inventory/receiving/new" element={<ReceivingForm />} />
            </Route>

            <Route path="inventory" element={<StockLedger />} />
            <Route path="inventory/receiving" element={<ReceivingList />} />
            <Route path="inventory/receiving/:id" element={<ReceivingDetail />} />

            <Route path="distribution" element={<DistributionList />} />
            <Route path="distribution/:id" element={<DistributionDetail />} />
            <Route element={<ProtectedRoute allowedRoles={[ADMIN, DISTRIBUTION]} />}>
              <Route path="distribution/new" element={<DistributionForm />} />
              <Route path="distribution/:id/edit" element={<DistributionForm />} />
            </Route>

            <Route element={<ProtectedRoute allowedRoles={[ADMIN]} />}>
              <Route path="users" element={<Users />} />
              <Route path="settings" element={<Settings />} />
            </Route>

            <Route path="*" element={<NotFound />} />
          </Route>
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Suspense>
  )
}
