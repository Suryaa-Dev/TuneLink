import { useState } from 'react'

/**
 * Input
 * Reusable text input with label, error, and icon support.
 * Props:
 *   label       - string label above input
 *   error       - string error message below input
 *   icon        - Lucide icon component (rendered left side)
 *   rightIcon   - Lucide icon component (rendered right side)
 *   placeholder - string
 *   type        - 'text' | 'email' | 'password' | etc.
 */
export default function Input({
  label,
  error,
  icon: Icon,
  rightIcon: RightIcon,
  onRightIconClick,
  style: extraStyle = {},
  containerStyle = {},
  ...props
}) {
  const [focused, setFocused] = useState(false)

  const borderColor = error
    ? 'var(--color-danger)'
    : focused
    ? 'var(--color-accent)'
    : 'var(--color-border-strong)'

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', ...containerStyle }}>
      {label && (
        <label
          style={{
            fontSize: '0.8rem',
            fontWeight: 500,
            color: 'var(--color-text-secondary)',
          }}
        >
          {label}
        </label>
      )}

      <div style={{ position: 'relative' }}>
        {Icon && (
          <div
            style={{
              position: 'absolute',
              left: '12px',
              top: '50%',
              transform: 'translateY(-50%)',
              color: focused ? 'var(--color-accent-light)' : 'var(--color-text-muted)',
              pointerEvents: 'none',
              display: 'flex',
              transition: 'color var(--transition-fast)',
            }}
          >
            <Icon size={16} />
          </div>
        )}

        <input
          style={{
            width: '100%',
            padding: Icon ? '11px 12px 11px 40px' : '11px 12px',
            paddingRight: RightIcon ? '40px' : '12px',
            background: 'var(--color-bg-elevated)',
            border: `1px solid ${borderColor}`,
            borderRadius: 'var(--radius-md)',
            color: 'var(--color-text-primary)',
            fontSize: '0.875rem',
            fontFamily: 'var(--font-sans)',
            outline: 'none',
            transition: 'border-color var(--transition-fast)',
            ...extraStyle,
          }}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          {...props}
        />

        {RightIcon && (
          <button
            type="button"
            onClick={onRightIconClick}
            style={{
              position: 'absolute',
              right: '12px',
              top: '50%',
              transform: 'translateY(-50%)',
              background: 'none',
              border: 'none',
              color: 'var(--color-text-muted)',
              cursor: 'pointer',
              display: 'flex',
              padding: '2px',
              transition: 'color var(--transition-fast)',
            }}
            onMouseEnter={e => (e.currentTarget.style.color = 'var(--color-text-primary)')}
            onMouseLeave={e => (e.currentTarget.style.color = 'var(--color-text-muted)')}
          >
            <RightIcon size={16} />
          </button>
        )}
      </div>

      {error && (
        <p style={{ fontSize: '0.75rem', color: 'var(--color-danger)' }}>{error}</p>
      )}
    </div>
  )
}
