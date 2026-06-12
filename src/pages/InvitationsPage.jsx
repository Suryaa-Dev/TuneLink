import { useState } from 'react'
import { Mail, UserPlus, Check, X, Clock, Loader2, RefreshCw, Trash2, Music2, User } from 'lucide-react'
import { useAuth } from '@/context/AuthContext.jsx'
import {
  useIncomingInvites,
  useOutgoingInvites,
  useRespondToInvite,
  useCancelInvite,
} from '@/hooks/useInvites.js'
import SendInviteModal from '@/components/shared/SendInviteModal.jsx'
import Badge from '@/components/ui/Badge.jsx'
import Button from '@/components/ui/Button.jsx'
import EmptyState from '@/components/ui/EmptyState.jsx'
import Skeleton from '@/components/ui/Skeleton.jsx'

/**
 * InvitationsPage  /invitations
 * Milestone 5: fully wired invite management.
 * - Incoming: accept / decline pending invites
 * - Outgoing: see sent invites, cancel pending ones
 * - "Invite someone" button opens SendInviteModal
 */
export default function InvitationsPage() {
  const { user } = useAuth()
  const [inviteOpen, setInviteOpen] = useState(false)
  const [tab, setTab] = useState('incoming')

  const { data: incoming = [], isLoading: loadingIn }   = useIncomingInvites(user?.id)
  const { data: outgoing = [], isLoading: loadingOut }  = useOutgoingInvites(user?.id)

  const pendingCount = incoming.filter(i => i.status === 'pending').length

  return (
    <div style={{ maxWidth: 720, margin: '0 auto' }}>
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: '28px', gap: '16px', flexWrap: 'wrap' }}>
        <div>
          <h1 style={{ fontSize: '1.8rem', fontWeight: 700, letterSpacing: '-0.02em', color: 'var(--color-text-primary)', marginBottom: '6px' }}>
            Invitations
          </h1>
          <p style={{ fontSize: '0.9rem', color: 'var(--color-text-secondary)' }}>
            Manage access to invite-only playlists
          </p>
        </div>
        <Button onClick={() => setInviteOpen(true)}>
          <UserPlus size={15} /> Invite someone
        </Button>
      </div>

      {/* Tab switcher */}
      <div style={{ display: 'flex', gap: '4px', padding: '4px', background: 'var(--color-bg-surface)', borderRadius: 'var(--radius-md)', marginBottom: '24px', border: '1px solid var(--color-border)', width: 'fit-content' }}>
        {[
          { key: 'incoming', label: 'Incoming', icon: Mail,     count: pendingCount },
          { key: 'outgoing', label: 'Sent',     icon: UserPlus, count: null },
        ].map(({ key, label, icon: Icon, count }) => (
          <button
            key={key}
            onClick={() => setTab(key)}
            style={{
              display: 'flex', alignItems: 'center', gap: '7px',
              padding: '7px 16px',
              borderRadius: 'var(--radius-sm)',
              border: 'none', cursor: 'pointer',
              background: tab === key ? 'var(--color-bg-elevated)' : 'transparent',
              color: tab === key ? 'var(--color-text-primary)' : 'var(--color-text-secondary)',
              fontSize: '0.85rem', fontWeight: tab === key ? 600 : 400,
              fontFamily: 'var(--font-sans)',
              transition: 'all var(--transition-fast)',
            }}
          >
            <Icon size={14} /> {label}
            {count > 0 && (
              <span style={{ background: 'var(--color-accent)', color: 'white', borderRadius: 'var(--radius-full)', fontSize: '0.7rem', fontWeight: 700, minWidth: 18, height: 18, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '0 5px' }}>
                {count}
              </span>
            )}
          </button>
        ))}
      </div>

      {/* Incoming tab */}
      {tab === 'incoming' && (
        loadingIn ? <InviteListSkeleton /> : incoming.length === 0 ? (
          <EmptyState
            icon={Mail}
            title="No invitations yet"
            description="When someone invites you to an invite-only playlist, it will appear here."
          />
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            {incoming.map(invite => (
              <IncomingInviteRow key={invite.id} invite={invite} userId={user?.id} />
            ))}
          </div>
        )
      )}

      {/* Outgoing tab */}
      {tab === 'outgoing' && (
        loadingOut ? <InviteListSkeleton /> : outgoing.length === 0 ? (
          <EmptyState
            icon={UserPlus}
            title="No sent invitations"
            description="Invite friends by username or email to give them access to your invite-only playlists."
            action={
              <Button size="sm" variant="ghost" onClick={() => setInviteOpen(true)}>
                <UserPlus size={13} /> Send an invite
              </Button>
            }
          />
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            {outgoing.map(invite => (
              <OutgoingInviteRow key={invite.id} invite={invite} inviterId={user?.id} />
            ))}
          </div>
        )
      )}

      <SendInviteModal isOpen={inviteOpen} onClose={() => setInviteOpen(false)} />
    </div>
  )
}

// ── Incoming row ───────────────────────────────────────────
function IncomingInviteRow({ invite, userId }) {
  const respondMutation = useRespondToInvite()
  const [acting, setActing] = useState(null)

  const handleRespond = async (response) => {
    setActing(response)
    try {
      await respondMutation.mutateAsync({ inviteId: invite.id, userId, response })
    } finally {
      setActing(null)
    }
  }

  const inviter  = invite.inviter
  const playlist = invite.playlist

  return (
    <div style={{
      background: 'var(--color-bg-surface)',
      border: `1px solid ${invite.status === 'pending' ? 'var(--color-border-strong)' : 'var(--color-border)'}`,
      borderRadius: 'var(--radius-lg)',
      padding: '14px 16px',
      display: 'flex', alignItems: 'center', gap: '14px',
      transition: 'border-color var(--transition-fast)',
      opacity: invite.status !== 'pending' ? 0.7 : 1,
    }}>
      {/* Inviter avatar */}
      <ProfileAvatar profile={inviter} size={40} />

      {/* Info */}
      <div style={{ flex: 1, minWidth: 0 }}>
        <p style={{ fontSize: '0.875rem', fontWeight: 500, color: 'var(--color-text-primary)', marginBottom: '2px' }}>
          <span style={{ color: 'var(--color-accent-light)' }}>@{inviter?.username}</span>
          {' '}invited you to{' '}
          <span style={{ fontWeight: 600 }}>{playlist?.title}</span>
        </p>
        <p style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)' }}>
          {timeAgo(invite.created_at)}
        </p>
      </div>

      {/* Playlist thumbnail */}
      <PlaylistThumb playlist={playlist} />

      {/* Status / Actions */}
      {invite.status === 'pending' ? (
        <div style={{ display: 'flex', gap: '8px', flexShrink: 0 }}>
          <Button
            size="sm"
            onClick={() => handleRespond('accepted')}
            disabled={!!acting}
          >
            {acting === 'accepted'
              ? <Loader2 size={13} style={{ animation: 'spin 1s linear infinite' }} />
              : <Check size={13} />
            } Accept
          </Button>
          <Button
            size="sm"
            variant="danger"
            onClick={() => handleRespond('declined')}
            disabled={!!acting}
          >
            {acting === 'declined'
              ? <Loader2 size={13} style={{ animation: 'spin 1s linear infinite' }} />
              : <X size={13} />
            } Decline
          </Button>
        </div>
      ) : (
        <StatusBadge status={invite.status} />
      )}
    </div>
  )
}

// ── Outgoing row ───────────────────────────────────────────
function OutgoingInviteRow({ invite, inviterId }) {
  const cancelMutation = useCancelInvite()
  const [cancelling, setCancelling] = useState(false)

  const handleCancel = async () => {
    if (!window.confirm('Cancel this invitation?')) return
    setCancelling(true)
    try {
      await cancelMutation.mutateAsync({ inviteId: invite.id, inviterId })
    } finally {
      setCancelling(false)
    }
  }

  const invitee  = invite.invitee
  const playlist = invite.playlist
  const label    = invitee
    ? (invitee.display_name || `@${invitee.username}`)
    : invite.invitee_email

  return (
    <div style={{
      background: 'var(--color-bg-surface)',
      border: '1px solid var(--color-border)',
      borderRadius: 'var(--radius-lg)',
      padding: '14px 16px',
      display: 'flex', alignItems: 'center', gap: '14px',
      opacity: invite.status !== 'pending' ? 0.65 : 1,
    }}>
      {/* Invitee avatar / email icon */}
      {invitee
        ? <ProfileAvatar profile={invitee} size={40} />
        : (
          <div style={{ width: 40, height: 40, borderRadius: '50%', background: 'var(--color-bg-elevated)', border: '1px solid var(--color-border)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
            <Mail size={16} color="var(--color-text-muted)" />
          </div>
        )
      }

      <div style={{ flex: 1, minWidth: 0 }}>
        <p style={{ fontSize: '0.875rem', fontWeight: 500, color: 'var(--color-text-primary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
          {label}
          {invitee?.username && invitee.display_name && (
            <span style={{ color: 'var(--color-text-muted)', fontWeight: 400, marginLeft: 6, fontSize: '0.8rem' }}>@{invitee.username}</span>
          )}
        </p>
        <p style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)' }}>
          {playlist?.title} · {timeAgo(invite.created_at)}
        </p>
      </div>

      <PlaylistThumb playlist={playlist} />

      <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexShrink: 0 }}>
        <StatusBadge status={invite.status} />
        {invite.status === 'pending' && (
          <button
            onClick={handleCancel}
            disabled={cancelling}
            title="Cancel invite"
            style={{ background: 'none', border: 'none', color: 'var(--color-text-muted)', cursor: 'pointer', display: 'flex', padding: '4px', borderRadius: 'var(--radius-sm)', transition: 'color var(--transition-fast)' }}
            onMouseEnter={e => (e.currentTarget.style.color = 'var(--color-danger)')}
            onMouseLeave={e => (e.currentTarget.style.color = 'var(--color-text-muted)')}
          >
            {cancelling ? <Loader2 size={15} style={{ animation: 'spin 1s linear infinite' }} /> : <Trash2 size={15} />}
          </button>
        )}
      </div>
    </div>
  )
}

// ── Shared sub-components ──────────────────────────────────
function ProfileAvatar({ profile, size = 36 }) {
  return (
    <div style={{ width: size, height: size, borderRadius: '50%', background: 'var(--color-accent-dim)', border: '1px solid rgba(124,58,237,0.3)', display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden', flexShrink: 0 }}>
      {profile?.avatar_url
        ? <img src={profile.avatar_url} alt={profile.username} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
        : <span style={{ fontSize: size * 0.38, fontWeight: 700, color: 'var(--color-accent-light)' }}>
            {(profile?.display_name || profile?.username || '?')[0].toUpperCase()}
          </span>
      }
    </div>
  )
}

function PlaylistThumb({ playlist }) {
  if (!playlist) return null
  return (
    <div style={{ width: 36, height: 36, borderRadius: 'var(--radius-sm)', overflow: 'hidden', flexShrink: 0, background: 'var(--color-bg-elevated)', border: '1px solid var(--color-border)' }}>
      {playlist.thumbnail_url
        ? <img src={playlist.thumbnail_url} alt={playlist.title} style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
        : <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><Music2 size={14} color="var(--color-text-muted)" /></div>
      }
    </div>
  )
}

const STATUS_CONFIG = {
  pending:  { label: 'Pending',  variant: 'warning', Icon: Clock },
  accepted: { label: 'Accepted', variant: 'success', Icon: Check },
  declined: { label: 'Declined', variant: 'danger',  Icon: X },
}

function StatusBadge({ status }) {
  const cfg = STATUS_CONFIG[status] || STATUS_CONFIG.pending
  return (
    <Badge variant={cfg.variant}>
      <cfg.Icon size={11} /> {cfg.label}
    </Badge>
  )
}

function InviteListSkeleton() {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
      {[1, 2, 3].map(i => (
        <div key={i} style={{ display: 'flex', alignItems: 'center', gap: '14px', padding: '14px 16px', background: 'var(--color-bg-surface)', border: '1px solid var(--color-border)', borderRadius: 'var(--radius-lg)' }}>
          <Skeleton width="40px" height="40px" borderRadius="50%" />
          <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '6px' }}>
            <Skeleton height="14px" width="55%" />
            <Skeleton height="12px" width="30%" />
          </div>
          <Skeleton width="36px" height="36px" borderRadius="6px" />
          <Skeleton width="80px" height="30px" borderRadius="6px" />
        </div>
      ))}
    </div>
  )
}

function timeAgo(isoString) {
  const diff = Date.now() - new Date(isoString).getTime()
  const mins  = Math.floor(diff / 60000)
  if (mins < 1)   return 'just now'
  if (mins < 60)  return `${mins}m ago`
  const hours = Math.floor(mins / 60)
  if (hours < 24) return `${hours}h ago`
  const days = Math.floor(hours / 24)
  if (days < 30)  return `${days}d ago`
  return new Date(isoString).toLocaleDateString()
}
