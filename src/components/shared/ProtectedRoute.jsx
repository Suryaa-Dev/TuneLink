import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '@/context/AuthContext.jsx'
import Skeleton from '@/components/ui/Skeleton.jsx'

/**
 * ProtectedRoute
 * ──────────────
 * Wraps any Route that requires authentication.
 * - While the session check is in flight → shows a full-page loader
 * - If unauthenticated → redirects to /login, preserving the intended path
 * - If authenticated → renders children via <Outlet>
 *
 * Usage (in App.jsx):
 *   <Route element={<ProtectedRoute />}>
 *     <Route path="/dashboard" element={<DashboardPage />} />
 *   </Route>
 */
export default function ProtectedRoute() {
  const { isAuthenticated, loading } = useAuth()
  const location = useLocation()

  // Still checking session — show a minimal full-page skeleton
  if (loading) {
    return <AuthLoadingScreen />
  }

  // Not logged in — redirect to /login, preserve where they wanted to go
  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />
  }

  // Authenticated — render the nested route
  return <Outlet />
}

/** Full-page loading screen shown while session is being restored */
function AuthLoadingScreen() {
  return (
    <div
      style={{
        minHeight: '100dvh',
        background: 'var(--color-bg-base)',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: '24px',
      }}
    >
      {/* Animated logo mark */}
      <div
        style={{
          width: 48,
          height: 48,
          background: 'var(--color-accent)',
          borderRadius: 'var(--radius-lg)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          animation: 'pulse-glow 1.8s ease-in-out infinite',
        }}
      >
        <svg width="22" height="22" viewBox="0 0 22 22" fill="none">
          <path d="M5 18V4l14 7-14 7z" fill="white" />
        </svg>
      </div>

      {/* Skeleton lines */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', alignItems: 'center' }}>
        <Skeleton width="160px" height="14px" />
        <Skeleton width="100px" height="12px" />
      </div>
    </div>
  )
}
