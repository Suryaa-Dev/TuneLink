import { Outlet, Link, Navigate } from 'react-router-dom'
import { Music2 } from 'lucide-react'
import { useAuth } from '@/context/AuthContext.jsx'

/**
 * AuthLayout
 * Centered card for /login and /register.
 * Redirects to /dashboard if user is already signed in.
 */
export default function AuthLayout() {
  const { isAuthenticated, loading } = useAuth()

  // While checking session, render nothing (avoids flash of login screen)
  if (loading) return null

  // Already logged in — go to app
  if (isAuthenticated) return <Navigate to="/dashboard" replace />

  return (
    <div className="auth-wrapper" style={{ minHeight: '100dvh', background: 'var(--color-bg-base)', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '24px', backgroundImage: 'radial-gradient(ellipse 60% 50% at 50% 0%, rgba(124, 58, 237, 0.12) 0%, transparent 70%)' }}>
      {/* Logo */}
      <Link to="/" style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '40px', color: 'var(--color-text-primary)' }}>
        <div style={{ width: 36, height: 36, background: 'var(--color-accent)', borderRadius: 'var(--radius-md)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <Music2 size={18} color="white" />
        </div>
        <span style={{ fontSize: '1.2rem', fontWeight: 700, letterSpacing: '-0.02em' }}>TuneLink</span>
      </Link>

      {/* Card */}
      <div className="auth-card" style={{ width: '100%', maxWidth: 400, background: 'var(--color-bg-surface)', border: '1px solid var(--color-border)', borderRadius: 'var(--radius-xl)', padding: '40px', boxShadow: 'var(--shadow-lg)' }}>
        <Outlet />
      </div>

      <p style={{ marginTop: '24px', fontSize: '0.8rem', color: 'var(--color-text-muted)' }}>
        © 2025 TuneLink
      </p>
    </div>
  )
}
