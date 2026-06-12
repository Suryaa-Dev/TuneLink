/**
 * Button
 * Reusable button with variant support.
 * Variants: 'primary' | 'ghost' | 'danger' | 'outline'
 * Sizes:    'sm' | 'md' | 'lg'
 */

const VARIANT_STYLES = {
  primary: {
    base: {
      background: 'var(--color-accent)',
      color: 'white',
      border: 'none',
    },
    hover: {
      background: 'var(--color-accent-hover)',
      boxShadow: 'var(--shadow-accent)',
    },
  },
  ghost: {
    base: {
      background: 'transparent',
      color: 'var(--color-text-secondary)',
      border: '1px solid var(--color-border)',
    },
    hover: {
      background: 'var(--color-bg-hover)',
      color: 'var(--color-text-primary)',
      borderColor: 'var(--color-border-strong)',
    },
  },
  outline: {
    base: {
      background: 'transparent',
      color: 'var(--color-accent-light)',
      border: '1px solid var(--color-accent)',
    },
    hover: {
      background: 'var(--color-accent-dim)',
    },
  },
  danger: {
    base: {
      background: 'transparent',
      color: 'var(--color-danger)',
      border: '1px solid rgba(239, 68, 68, 0.3)',
    },
    hover: {
      background: 'rgba(239, 68, 68, 0.1)',
      borderColor: 'var(--color-danger)',
    },
  },
}

const SIZE_STYLES = {
  sm: { padding: '6px 12px', fontSize: '0.8rem', borderRadius: 'var(--radius-sm)' },
  md: { padding: '10px 18px', fontSize: '0.875rem', borderRadius: 'var(--radius-md)' },
  lg: { padding: '13px 24px', fontSize: '1rem', borderRadius: 'var(--radius-md)' },
}

export default function Button({
  children,
  variant = 'primary',
  size = 'md',
  fullWidth = false,
  disabled = false,
  onClick,
  type = 'button',
  style: extraStyle = {},
  ...props
}) {
  const v = VARIANT_STYLES[variant] || VARIANT_STYLES.primary
  const s = SIZE_STYLES[size] || SIZE_STYLES.md

  const baseStyle = {
    ...s,
    ...v.base,
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '8px',
    fontFamily: 'var(--font-sans)',
    fontWeight: 500,
    cursor: disabled ? 'not-allowed' : 'pointer',
    opacity: disabled ? 0.5 : 1,
    transition: 'all var(--transition-fast)',
    width: fullWidth ? '100%' : 'auto',
    outline: 'none',
    whiteSpace: 'nowrap',
    ...extraStyle,
  }

  return (
    <button
      type={type}
      disabled={disabled}
      onClick={disabled ? undefined : onClick}
      style={baseStyle}
      onMouseEnter={e => {
        if (!disabled) {
          Object.assign(e.currentTarget.style, v.hover)
        }
      }}
      onMouseLeave={e => {
        if (!disabled) {
          Object.assign(e.currentTarget.style, v.base)
          // Restore size styles since hover may have changed padding area
          if (v.hover.background) e.currentTarget.style.background = v.base.background || 'transparent'
          if (v.hover.color) e.currentTarget.style.color = v.base.color
          if (v.hover.borderColor) e.currentTarget.style.borderColor = v.base.border?.split(' ').pop() || ''
          e.currentTarget.style.boxShadow = 'none'
        }
      }}
      {...props}
    >
      {children}
    </button>
  )
}
