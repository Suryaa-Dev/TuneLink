import { useNavigate } from 'react-router-dom'
import { Bell, MessageSquare, Reply, UserPlus, Check, CheckCheck, Trash2, Music2, Loader2 } from 'lucide-react'
import { useAuth } from '@/context/AuthContext.jsx'
import {
  useNotifications,
  useMarkRead,
  useDeleteNotification,
} from '@/hooks/useNotifications.js'
import Button from '@/components/ui/Button.jsx'
import EmptyState from '@/components/ui/EmptyState.jsx'
import Skeleton from '@/components/ui/Skeleton.jsx'

/**
 * NotificationsPage  /notifications
 * ────────────────────────────────────
 * Grouped notification list.
 * Clicking a notification marks it read and navigates to the relevant playlist.
 * "Mark all read" button in header.
 */
export default function NotificationsPage() {
  const { user }     = useAuth()
  const navigate     = useNavigate()
  const { data: notifications = [], isLoading } = useNotifications(user?.id)
  const markRead     = useMarkRead()
  const deleteNotif  = useDeleteNotification()

  const unreadCount = notifications.filter(n => !n.is_read).length
  const hasAny      = notifications.length > 0

  const handleMarkAll = () => {
    if (!user || unreadCount === 0) return
    markRead.mutate({ userId: user.id, markAll: true })
  }

  const handleClick = async (notif) => {
    // Mark read
    if (!notif.is_read) {
      markRead.mutate({ notifId: notif.id, userId: user.id })
    }
    // Navigate to the relevant playlist
    if (notif.playlist_id) {
      navigate(`/playlist/${notif.playlist_id}`)
    }
  }

  const handleDelete = (e, notif) => {
    e.stopPropagation()
    deleteNotif.mutate({ notifId: notif.id, userId: user.id })
  }

  // Group by date: Today / Yesterday / Earlier
  const groups = groupByDate(notifications)

  return (
    <div style={{ maxWidth: 680, margin: '0 auto' }}>
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: '28px', gap: '16px', flexWrap: 'wrap' }}>
        <div>
          <h1 style={{ fontSize: '1.8rem', fontWeight: 700, letterSpacing: '-0.02em', color: 'var(--color-text-primary)', marginBottom: '6px', display: 'flex', alignItems: 'center', gap: '12px' }}>
            Notifications
            {unreadCount > 0 && (
              <span style={{ fontSize: '1rem', fontWeight: 700, background: 'var(--color-accent)', color: 'white', borderRadius: 'var(--radius-full)', minWidth: 26, height: 26, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', padding: '0 8px' }}>
                {unreadCount}
              </span>
            )}
          </h1>
          <p style={{ fontSize: '0.9rem', color: 'var(--color-text-secondary)' }}>
            Comments, replies, and invite updates
          </p>
        </div>
        {unreadCount > 0 && (
          <Button
            variant="ghost"
            size="sm"
            onClick={handleMarkAll}
            disabled={markRead.isPending}
          >
            {markRead.isPending
              ? <Loader2 size={14} style={{ animation: 'spin 1s linear infinite' }} />
              : <CheckCheck size={14} />
            }
            Mark all read
          </Button>
        )}
      </div>

      {/* Content */}
      {isLoading ? (
        <NotifSkeleton />
      ) : !hasAny ? (
        <EmptyState
          icon={Bell}
          title="You're all caught up"
          description="When someone comments on your songs, replies to you, or responds to an invite, you'll see it here."
        />
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '28px' }}>
          {groups.map(({ label, items }) => (
            <div key={label}>
              <p style={{ fontSize: '0.72rem', fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: 'var(--color-text-muted)', marginBottom: '10px', padding: '0 4px' }}>
                {label}
              </p>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '3px' }}>
                {items.map(notif => (
                  <NotifRow
                    key={notif.id}
                    notif={notif}
                    onClick={() => handleClick(notif)}
                    onDelete={(e) => handleDelete(e, notif)}
                  />
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      <style>{`@keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }`}</style>
    </div>
  )
}

// ── Notification row ───────────────────────────────────────
function NotifRow({ notif, onClick, onDelete }) {
  const { icon: Icon, color, label } = NOTIF_CONFIG[notif.type] || NOTIF_CONFIG.comment
  const isUnread = !notif.is_read

  return (
    <div
      onClick={onClick}
      style={{
        display: 'flex',
        alignItems: 'flex-start',
        gap: '14px',
        padding: '14px 16px',
        borderRadius: 'var(--radius-lg)',
        cursor: 'pointer',
        background: isUnread ? 'var(--color-bg-surface)' : 'transparent',
        border: `1px solid ${isUnread ? 'var(--color-border-strong)' : 'transparent'}`,
        position: 'relative',
        transition: 'background var(--transition-fast), border-color var(--transition-fast)',
      }}
      onMouseEnter={e => {
        e.currentTarget.style.background = 'var(--color-bg-hover)'
        e.currentTarget.style.borderColor = 'var(--color-border)'
        e.currentTarget.querySelector('.notif-delete').style.opacity = '1'
      }}
      onMouseLeave={e => {
        e.currentTarget.style.background = isUnread ? 'var(--color-bg-surface)' : 'transparent'
        e.currentTarget.style.borderColor = isUnread ? 'var(--color-border-strong)' : 'transparent'
        e.currentTarget.querySelector('.notif-delete').style.opacity = '0'
      }}
    >
      {/* Unread dot */}
      {isUnread && (
        <div style={{ position: 'absolute', top: 18, left: 6, width: 6, height: 6, borderRadius: '50%', background: 'var(--color-accent)', flexShrink: 0 }} />
      )}

      {/* Actor avatar */}
      <div style={{ position: 'relative', flexShrink: 0 }}>
        <ActorAvatar actor={notif.actor} />
        {/* Type badge */}
        <div style={{ position: 'absolute', bottom: -2, right: -2, width: 18, height: 18, borderRadius: '50%', background: color, display: 'flex', alignItems: 'center', justifyContent: 'center', border: '2px solid var(--color-bg-base)' }}>
          <Icon size={9} color="white" />
        </div>
      </div>

      {/* Body */}
      <div style={{ flex: 1, minWidth: 0 }}>
        <p style={{ fontSize: '0.875rem', color: 'var(--color-text-primary)', lineHeight: 1.5, marginBottom: '4px' }}>
          <strong>{notif.actor?.display_name || `@${notif.actor?.username}`}</strong>
          {' '}{label}
          {notif.song_title && (
            <> on <span style={{ fontWeight: 500, color: 'var(--color-accent-light)' }}>
              {truncate(notif.song_title, 40)}
            </span></>
          )}
          {!notif.song_title && notif.playlist_title && (
            <> — <span style={{ fontWeight: 500, color: 'var(--color-accent-light)' }}>
              {truncate(notif.playlist_title, 40)}
            </span></>
          )}
        </p>

        {/* Comment preview */}
        {notif.comment_body && (
          <p style={{ fontSize: '0.8rem', color: 'var(--color-text-secondary)', lineHeight: 1.5, padding: '6px 10px', background: 'var(--color-bg-elevated)', borderRadius: 'var(--radius-sm)', borderLeft: '2px solid var(--color-border-strong)', marginBottom: '4px', fontStyle: 'italic' }}>
            "{truncate(notif.comment_body, 120)}"
          </p>
        )}

        {/* Meta */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <span style={{ fontSize: '0.72rem', color: 'var(--color-text-muted)' }}>
            {timeAgo(notif.created_at)}
          </span>
          {notif.playlist_title && (
            <>
              <span style={{ color: 'var(--color-border)', fontSize: '0.7rem' }}>·</span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '0.72rem', color: 'var(--color-text-muted)' }}>
                <Music2 size={10} />
                {truncate(notif.playlist_title, 28)}
              </span>
            </>
          )}
        </div>
      </div>

      {/* Delete button */}
      <button
        className="notif-delete"
        onClick={onDelete}
        title="Dismiss"
        style={{
          opacity: 0,
          background: 'none', border: 'none',
          color: 'var(--color-text-muted)',
          cursor: 'pointer', padding: '4px',
          borderRadius: 'var(--radius-sm)',
          display: 'flex', flexShrink: 0,
          transition: 'opacity var(--transition-fast), color var(--transition-fast)',
        }}
        onMouseEnter={e => (e.currentTarget.style.color = 'var(--color-danger)')}
        onMouseLeave={e => (e.currentTarget.style.color = 'var(--color-text-muted)')}
      >
        <Trash2 size={14} />
      </button>
    </div>
  )
}

// ── Actor avatar ───────────────────────────────────────────
function ActorAvatar({ actor }) {
  const initials = (actor?.display_name || actor?.username || '?')[0].toUpperCase()
  return (
    <div style={{ width: 40, height: 40, borderRadius: '50%', background: 'var(--color-accent-dim)', border: '1.5px solid rgba(124,58,237,0.3)', overflow: 'hidden', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      {actor?.avatar_url
        ? <img src={actor.avatar_url} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
        : <span style={{ fontSize: '0.9rem', fontWeight: 700, color: 'var(--color-accent-light)' }}>{initials}</span>
      }
    </div>
  )
}

function NotifSkeleton() {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
      {Array.from({ length: 6 }).map((_, i) => (
        <div key={i} style={{ display: 'flex', gap: '14px', padding: '14px 16px', alignItems: 'flex-start' }}>
          <Skeleton width="40px" height="40px" borderRadius="50%" />
          <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '7px' }}>
            <Skeleton height="14px" width={`${50 + (i * 11) % 35}%`} />
            <Skeleton height="12px" width="80%" />
            <Skeleton height="11px" width="25%" />
          </div>
        </div>
      ))}
    </div>
  )
}

// ── Config ─────────────────────────────────────────────────
const NOTIF_CONFIG = {
  comment:         { icon: MessageSquare, color: '#7C3AED', label: 'commented'              },
  reply:           { icon: Reply,         color: '#2563EB', label: 'replied to your comment' },
  invite_received: { icon: UserPlus,      color: '#059669', label: 'invited you to'          },
  invite_accepted: { icon: Check,         color: '#D97706', label: 'accepted your invite to' },
}

// ── Helpers ────────────────────────────────────────────────
function truncate(str, max) {
  if (!str) return ''
  return str.length > max ? str.slice(0, max) + '…' : str
}

function timeAgo(iso) {
  const diff = Date.now() - new Date(iso).getTime()
  const m = Math.floor(diff / 60000)
  if (m < 1)   return 'just now'
  if (m < 60)  return `${m}m ago`
  const h = Math.floor(m / 60)
  if (h < 24)  return `${h}h ago`
  const d = Math.floor(h / 24)
  if (d < 7)   return `${d}d ago`
  return new Date(iso).toLocaleDateString()
}

function groupByDate(notifications) {
  const today     = new Date(); today.setHours(0,0,0,0)
  const yesterday = new Date(today); yesterday.setDate(today.getDate() - 1)

  const groups = { Today: [], Yesterday: [], Earlier: [] }

  for (const n of notifications) {
    const d = new Date(n.created_at); d.setHours(0,0,0,0)
    if (d.getTime() === today.getTime())     groups.Today.push(n)
    else if (d.getTime() === yesterday.getTime()) groups.Yesterday.push(n)
    else groups.Earlier.push(n)
  }

  return Object.entries(groups)
    .filter(([, items]) => items.length > 0)
    .map(([label, items]) => ({ label, items }))
}
