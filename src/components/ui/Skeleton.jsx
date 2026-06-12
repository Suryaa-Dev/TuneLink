/**
 * Skeleton
 * Shimmer loading placeholder.
 * Use width, height, and borderRadius to shape it.
 */
export default function Skeleton({ width = '100%', height = '16px', borderRadius, style: extra = {} }) {
  return (
    <div
      className="skeleton"
      style={{
        width,
        height,
        borderRadius: borderRadius || 'var(--radius-md)',
        flexShrink: 0,
        ...extra,
      }}
    />
  )
}

/**
 * SkeletonText
 * Multiple lines of skeleton text.
 */
export function SkeletonText({ lines = 3, gap = '8px' }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap }}>
      {Array.from({ length: lines }).map((_, i) => (
        <Skeleton
          key={i}
          height="14px"
          width={i === lines - 1 ? '60%' : '100%'}
        />
      ))}
    </div>
  )
}

/**
 * SkeletonCard
 * Playlist-card-shaped skeleton.
 */
export function SkeletonCard() {
  return (
    <div
      style={{
        background: 'var(--color-bg-surface)',
        border: '1px solid var(--color-border)',
        borderRadius: 'var(--radius-lg)',
        padding: '16px',
        display: 'flex',
        flexDirection: 'column',
        gap: '12px',
      }}
    >
      <Skeleton height="160px" borderRadius="var(--radius-md)" />
      <Skeleton height="14px" width="70%" />
      <Skeleton height="12px" width="45%" />
    </div>
  )
}
