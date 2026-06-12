import { Outlet, Link } from 'react-router-dom'
import { Music2 } from 'lucide-react'

/**
 * PublicLayout
 * Used for / (landing) and /u/:username (public profiles)
 * Contains a minimal nav header, no sidebar, no player
 */
export default function PublicLayout() {
  return (
    <div
      style={{
        minHeight: '100dvh',
        background: 'var(--color-bg-base)',
        display: 'flex',
        flexDirection: 'column',
      }}
    >
      {/* Top navigation bar */}
      <nav
        className="public-nav"
        style={{
          position: 'sticky',
          top: 0,
          zIndex: 50,
          height: 'var(--header-height)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '0 32px',
          borderBottom: '1px solid var(--color-border)',
          background: 'rgba(15, 15, 17, 0.85)',
          backdropFilter: 'blur(12px)',
          WebkitBackdropFilter: 'blur(12px)',
        }}
      >
        {/* Logo */}
        <Link
          to="/"
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '10px',
            color: 'var(--color-text-primary)',
          }}
        >
          <div
            style={{
              width: 32,
              height: 32,
              background: 'var(--color-accent)',
              borderRadius: 'var(--radius-md)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Music2 size={16} color="white" />
          </div>
          <span
            style={{
              fontSize: '1.1rem',
              fontWeight: 700,
              letterSpacing: '-0.02em',
            }}
          >
            TuneLink
          </span>
        </Link>

        {/* Nav links */}
        <div className="public-nav-links" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <Link
            to="/login"
            className="nav-signin"
            style={{
              padding: '8px 16px',
              fontSize: '0.875rem',
              color: 'var(--color-text-secondary)',
              borderRadius: 'var(--radius-md)',
              transition: 'color var(--transition-fast)',
            }}
            onMouseEnter={e => (e.target.style.color = 'var(--color-text-primary)')}
            onMouseLeave={e => (e.target.style.color = 'var(--color-text-secondary)')}
          >
            Sign in
          </Link>
          <Link
            to="/register"
            style={{
              padding: '8px 18px',
              fontSize: '0.875rem',
              fontWeight: 500,
              background: 'var(--color-accent)',
              color: 'white',
              borderRadius: 'var(--radius-md)',
              transition: 'background var(--transition-fast)',
            }}
            onMouseEnter={e => (e.currentTarget.style.background = 'var(--color-accent-hover)')}
            onMouseLeave={e => (e.currentTarget.style.background = 'var(--color-accent)')}
          >
            Get started
          </Link>
        </div>
      </nav>

      {/* Page content */}
      <main style={{ flex: 1 }}>
        <Outlet />
      </main>
    </div>
  )
}
