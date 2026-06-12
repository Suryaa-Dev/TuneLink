import { Music2 } from 'lucide-react'

/**
 * EmptyState
 * Centered empty-state display with icon, title, description, and optional CTA.
 * Props:
 *   icon        - Lucide icon component (defaults to Music2)
 *   title       - main heading
 *   description - supporting text
 *   action      - ReactNode (usually a Button)
 */
export default function EmptyState({
  icon: Icon = Music2,
  title = 'Nothing here yet',
  description,
  action,
}) {
  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        textAlign: 'center',
        padding: '64px 32px',
        gap: '16px',
      }}
    >
      {/* Icon container */}
      <div
        style={{
          width: 56,
          height: 56,
          borderRadius: 'var(--radius-xl)',
          background: 'var(--color-bg-elevated)',
          border: '1px solid var(--color-border)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          marginBottom: '4px',
        }}
      >
        <Icon size={24} color="var(--color-text-muted)" />
      </div>

      <div style={{ maxWidth: 320 }}>
        <h3
          style={{
            fontSize: '1rem',
            fontWeight: 600,
            color: 'var(--color-text-primary)',
            marginBottom: '6px',
          }}
        >
          {title}
        </h3>
        {description && (
          <p
            style={{
              fontSize: '0.875rem',
              color: 'var(--color-text-muted)',
              lineHeight: 1.6,
            }}
          >
            {description}
          </p>
        )}
      </div>

      {action && <div style={{ marginTop: '8px' }}>{action}</div>}
    </div>
  )
}
