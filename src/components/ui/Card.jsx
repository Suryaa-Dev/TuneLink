/**
 * Card
 * Surface container with border and optional padding.
 * Used throughout the app for playlist cards, profile sections, etc.
 */
export default function Card({
  children,
  padding = '20px',
  hoverable = false,
  onClick,
  style: extra = {},
}) {
  const base = {
    background: 'var(--color-bg-surface)',
    border: '1px solid var(--color-border)',
    borderRadius: 'var(--radius-lg)',
    padding,
    transition: hoverable
      ? 'border-color var(--transition-fast), background var(--transition-fast), transform var(--transition-fast)'
      : undefined,
    cursor: onClick ? 'pointer' : undefined,
    ...extra,
  }

  return (
    <div
      style={base}
      onClick={onClick}
      onMouseEnter={
        hoverable
          ? e => {
              e.currentTarget.style.borderColor = 'var(--color-border-strong)'
              e.currentTarget.style.background = 'var(--color-bg-elevated)'
              e.currentTarget.style.transform = 'translateY(-1px)'
            }
          : undefined
      }
      onMouseLeave={
        hoverable
          ? e => {
              e.currentTarget.style.borderColor = 'var(--color-border)'
              e.currentTarget.style.background = 'var(--color-bg-surface)'
              e.currentTarget.style.transform = 'translateY(0)'
            }
          : undefined
      }
    >
      {children}
    </div>
  )
}
