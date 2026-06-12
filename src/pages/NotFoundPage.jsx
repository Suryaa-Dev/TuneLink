import { Link } from 'react-router-dom'
import { Music2, ArrowLeft } from 'lucide-react'

/**
 * NotFoundPage  /*(catch-all)
 * Shown for any unmatched route.
 */
export default function NotFoundPage() {
  return (
    <div
      style={{
        minHeight: '100dvh',
        background: 'var(--color-bg-base)',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        textAlign: 'center',
        padding: '32px',
        backgroundImage:
          'radial-gradient(ellipse 50% 40% at 50% 50%, rgba(124, 58, 237, 0.1) 0%, transparent 70%)',
      }}
    >
      {/* Icon */}
      <div
        style={{
          width: 64,
          height: 64,
          borderRadius: 'var(--radius-xl)',
          background: 'var(--color-accent-dim)',
          border: '1px solid rgba(124, 58, 237, 0.25)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          marginBottom: '24px',
        }}
      >
        <Music2 size={28} color="var(--color-accent-light)" />
      </div>

      {/* 404 */}
      <p
        style={{
          fontSize: '0.8rem',
          fontWeight: 600,
          letterSpacing: '0.15em',
          textTransform: 'uppercase',
          color: 'var(--color-accent-light)',
          marginBottom: '12px',
        }}
      >
        404 — Not found
      </p>

      <h1
        style={{
          fontSize: 'clamp(1.8rem, 5vw, 3rem)',
          fontWeight: 700,
          letterSpacing: '-0.03em',
          color: 'var(--color-text-primary)',
          marginBottom: '14px',
          lineHeight: 1.1,
        }}
      >
        This track doesn't exist
      </h1>

      <p
        style={{
          fontSize: '1rem',
          color: 'var(--color-text-secondary)',
          maxWidth: 360,
          lineHeight: 1.6,
          marginBottom: '36px',
        }}
      >
        The page you're looking for might have been removed, renamed, or never
        existed in the first place.
      </p>

      {/* Back link */}
      <Link
        to="/"
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: '8px',
          padding: '11px 22px',
          background: 'var(--color-accent)',
          color: 'white',
          borderRadius: 'var(--radius-md)',
          fontWeight: 500,
          fontSize: '0.9rem',
          transition: 'background var(--transition-fast)',
        }}
        onMouseEnter={e => (e.currentTarget.style.background = 'var(--color-accent-hover)')}
        onMouseLeave={e => (e.currentTarget.style.background = 'var(--color-accent)')}
      >
        <ArrowLeft size={16} /> Back to home
      </Link>
    </div>
  )
}
