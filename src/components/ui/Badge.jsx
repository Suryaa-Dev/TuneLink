/**
 * Badge
 * Small inline label for status, visibility, etc.
 * Variants: 'default' | 'accent' | 'success' | 'warning' | 'danger' | 'info'
 */

const VARIANT_MAP = {
  default: {
    background: 'var(--color-bg-elevated)',
    color: 'var(--color-text-secondary)',
    border: '1px solid var(--color-border)',
  },
  accent: {
    background: 'var(--color-accent-dim)',
    color: 'var(--color-accent-light)',
    border: '1px solid rgba(124, 58, 237, 0.25)',
  },
  success: {
    background: 'rgba(34, 197, 94, 0.12)',
    color: '#4ADE80',
    border: '1px solid rgba(34, 197, 94, 0.25)',
  },
  warning: {
    background: 'rgba(245, 158, 11, 0.12)',
    color: '#FCD34D',
    border: '1px solid rgba(245, 158, 11, 0.25)',
  },
  danger: {
    background: 'rgba(239, 68, 68, 0.12)',
    color: '#FCA5A5',
    border: '1px solid rgba(239, 68, 68, 0.25)',
  },
  info: {
    background: 'rgba(59, 130, 246, 0.12)',
    color: '#93C5FD',
    border: '1px solid rgba(59, 130, 246, 0.25)',
  },
}

export default function Badge({ children, variant = 'default', style: extra = {} }) {
  const v = VARIANT_MAP[variant] || VARIANT_MAP.default

  return (
    <span
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: '4px',
        padding: '2px 8px',
        borderRadius: 'var(--radius-full)',
        fontSize: '0.7rem',
        fontWeight: 500,
        letterSpacing: '0.02em',
        whiteSpace: 'nowrap',
        ...v,
        ...extra,
      }}
    >
      {children}
    </span>
  )
}
