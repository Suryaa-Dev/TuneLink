import { useState } from 'react'
import { useParams, Link, useNavigate } from 'react-router-dom'
import { User, Music2, ListMusic, AlertTriangle, UserPlus, Lock, Globe, Users } from 'lucide-react'
import { useAuth } from '@/context/AuthContext.jsx'
import { useProfile } from '@/hooks/useProfile.js'
import { usePublicPlaylists, useInvitedPlaylistsByOwner } from '@/hooks/usePlaylists.js'
import SendInviteModal from '@/components/shared/SendInviteModal.jsx'
import Badge from '@/components/ui/Badge.jsx'
import Button from '@/components/ui/Button.jsx'
import EmptyState from '@/components/ui/EmptyState.jsx'
import { SkeletonCard } from '@/components/ui/Skeleton.jsx'
import Skeleton from '@/components/ui/Skeleton.jsx'
import PlaylistCard from '@/components/shared/PlaylistCard.jsx'

/**
 * PublicProfilePage  /u/:username
 * Milestone 5:
 *  - Public playlists grid with visibility enforcement
 *  - "Invite to playlist" button for authenticated visitors
 *  - Own-profile redirect to /profile
 */
export default function PublicProfilePage() {
  const { username }  = useParams()
  const navigate      = useNavigate()
  const { isAuthenticated, profile: myProfile, user } = useAuth()

  const { data: profile, isLoading: profileLoading, isError } = useProfile(username)
  const { data: playlists = [], isLoading: playlistsLoading }  = usePublicPlaylists(profile?.id)
  const { data: sharedPlaylists = [], isLoading: loadingShared } = useInvitedPlaylistsByOwner(profile?.id, user?.id)

  const [inviteOpen, setInviteOpen] = useState(false)

  if (profileLoading) return <PublicProfileSkeleton />

  if (isError || profile === null) {
    return (
      <div style={{ maxWidth: 900, margin: '0 auto', padding: '80px 24px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '20px', textAlign: 'center' }}>
        <div style={{ width: 56, height: 56, borderRadius: 'var(--radius-xl)', background: 'var(--color-bg-surface)', border: '1px solid var(--color-border)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <AlertTriangle size={24} color="var(--color-text-muted)" />
        </div>
        <h1 style={{ fontSize: '1.4rem', fontWeight: 700, color: 'var(--color-text-primary)' }}>Profile not found</h1>
        <p style={{ color: 'var(--color-text-muted)', fontSize: '0.9rem' }}>
          No user with username <strong>@{username}</strong> exists on TuneLink.
        </p>
        <Link to="/"><Button variant="ghost" size="sm">← Back to home</Button></Link>
      </div>
    )
  }

  const isOwnProfile = myProfile?.id === profile.id

  // Private profile guard
  if (!profile.is_public && !isOwnProfile) {
    return (
      <div style={{ maxWidth: 900, margin: '0 auto', padding: '80px 24px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '20px', textAlign: 'center' }}>
        <div style={{ width: 56, height: 56, borderRadius: 'var(--radius-xl)', background: 'var(--color-bg-surface)', border: '1px solid var(--color-border)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <Lock size={24} color="var(--color-text-muted)" />
        </div>
        <h1 style={{ fontSize: '1.4rem', fontWeight: 700, color: 'var(--color-text-primary)' }}>Private profile</h1>
        <p style={{ color: 'var(--color-text-muted)', fontSize: '0.9rem' }}>
          @{username} has set their profile to private.
        </p>
        <Link to="/"><Button variant="ghost" size="sm">← Back to home</Button></Link>
      </div>
    )
  }

  return (
    <div style={{ maxWidth: 900, margin: '0 auto', padding: '40px 24px 80px' }}>
      {/* Profile header */}
      <div style={{ display: 'flex', gap: '24px', alignItems: 'flex-start', marginBottom: '40px', flexWrap: 'wrap' }}>
        {/* Avatar */}
        <div style={{ width: 96, height: 96, borderRadius: 'var(--radius-full)', background: 'var(--color-bg-surface)', border: '2px solid var(--color-border-strong)', display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden', flexShrink: 0 }}>
          {profile.avatar_url
            ? <img src={profile.avatar_url} alt={profile.display_name} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
            : <User size={40} color="var(--color-text-muted)" />
          }
        </div>

        <div style={{ flex: 1, minWidth: 200 }}>
          {/* Name + badges */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap', marginBottom: '6px' }}>
            <h1 style={{ fontSize: '1.6rem', fontWeight: 700, letterSpacing: '-0.02em', color: 'var(--color-text-primary)' }}>
              {profile.display_name || profile.username}
            </h1>
            <Badge variant="default">@{profile.username}</Badge>
            {isOwnProfile && <Badge variant="accent">You</Badge>}
          </div>

          {/* Bio */}
          {profile.bio && (
            <p style={{ fontSize: '0.9rem', color: 'var(--color-text-secondary)', marginBottom: '12px', lineHeight: 1.6, maxWidth: 480 }}>
              {profile.bio}
            </p>
          )}

          {/* Stats */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '16px', color: 'var(--color-text-muted)', fontSize: '0.85rem', marginBottom: '16px', flexWrap: 'wrap' }}>
            <span style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
              <Globe size={13} />
              {playlists.length} public playlist{playlists.length !== 1 ? 's' : ''}
            </span>
            {!isOwnProfile && sharedPlaylists.length > 0 && (
              <span style={{ display: 'flex', alignItems: 'center', gap: '5px', color: 'var(--color-accent-light)' }}>
                <Users size={13} />
                {sharedPlaylists.length} shared with you
              </span>
            )}
          </div>

          {/* Actions */}
          <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', alignItems: 'center' }}>
            {isOwnProfile ? (
              <Button variant="ghost" size="sm" onClick={() => navigate('/profile')}>
                <User size={14} /> Edit profile
              </Button>
            ) : isAuthenticated ? (
              <Button size="sm" onClick={() => setInviteOpen(true)}>
                <UserPlus size={14} /> Invite to playlist
              </Button>
            ) : (
              <Link to="/login">
                <Button size="sm" variant="ghost">
                  <UserPlus size={14} /> Sign in to invite
                </Button>
              </Link>
            )}

            {/* Music match placeholder — Milestone 6 */}
            {!isOwnProfile && isAuthenticated && (
              <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '6px 12px', background: 'var(--color-accent-dim)', border: '1px solid rgba(124, 58, 237, 0.2)', borderRadius: 'var(--radius-full)', fontSize: '0.78rem', color: 'var(--color-accent-light)', fontWeight: 500 }}>
                <Music2 size={12} />
                Music match — coming soon
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Section header */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '20px' }}>
        <Globe size={15} color="var(--color-text-muted)" />
        <h2 style={{ fontSize: '1rem', fontWeight: 600, color: 'var(--color-text-primary)' }}>Public playlists</h2>
      </div>

      {/* Playlist grid */}
      {playlistsLoading ? (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: '20px' }}>
          {Array.from({ length: 4 }).map((_, i) => <SkeletonCard key={i} />)}
        </div>
      ) : playlists.length === 0 ? (
        <EmptyState
          icon={ListMusic}
          title="No public playlists"
          description={isOwnProfile
            ? "You haven't made any playlists public yet. Change a playlist's visibility in Edit details."
            : `@${profile.username} hasn't shared any playlists yet.`
          }
          action={isOwnProfile && (
            <Button size="sm" variant="ghost" onClick={() => navigate('/dashboard')}>
              Go to library
            </Button>
          )}
        />
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: '20px' }}>
          {playlists.map(pl => (
            <PlaylistCard key={pl.id} playlist={pl} isOwner={false} />
          ))}
        </div>
      )}

      {/* ── Shared with you (invite-only playlists this owner gave you access to) ── */}
      {!isOwnProfile && isAuthenticated && (
        <div style={{ marginTop: '40px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '20px' }}>
            <Users size={15} color="var(--color-accent-light)" />
            <h2 style={{ fontSize: '1rem', fontWeight: 600, color: 'var(--color-text-primary)' }}>
              Shared with you
            </h2>
            {sharedPlaylists.length > 0 && (
              <span style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)', background: 'var(--color-bg-elevated)', border: '1px solid var(--color-border)', borderRadius: 'var(--radius-full)', padding: '1px 8px' }}>
                {sharedPlaylists.length}
              </span>
            )}
          </div>

          {loadingShared ? (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: '20px' }}>
              {Array.from({ length: 2 }).map((_, i) => <SkeletonCard key={i} />)}
            </div>
          ) : sharedPlaylists.length === 0 ? (
            <div style={{ padding: '20px', background: 'var(--color-bg-surface)', border: '1px dashed var(--color-border)', borderRadius: 'var(--radius-lg)', textAlign: 'center' }}>
              <p style={{ fontSize: '0.85rem', color: 'var(--color-text-muted)' }}>
                @{profile.username} hasn't shared any invite-only playlists with you yet.
              </p>
            </div>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: '20px' }}>
              {sharedPlaylists.map(pl => (
                <PlaylistCard key={pl.id} playlist={pl} isOwner={false} />
              ))}
            </div>
          )}
        </div>
      )}

      {/* Send invite modal — pre-filled with this user's username */}
      <SendInviteModal
        isOpen={inviteOpen}
        onClose={() => setInviteOpen(false)}
        preselectedUsername={isOwnProfile ? null : profile.username}
      />
    </div>
  )
}

function PublicProfileSkeleton() {
  return (
    <div style={{ maxWidth: 900, margin: '0 auto', padding: '40px 24px' }}>
      <div style={{ display: 'flex', gap: '24px', alignItems: 'center', marginBottom: '40px' }}>
        <Skeleton width="96px" height="96px" borderRadius="50%" />
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '10px' }}>
          <Skeleton width="200px" height="28px" />
          <Skeleton width="120px" height="16px" />
          <Skeleton width="160px" height="14px" />
          <Skeleton width="120px" height="32px" borderRadius="var(--radius-md)" />
        </div>
      </div>
      <Skeleton width="160px" height="20px" style={{ marginBottom: 20 }} />
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: '20px' }}>
        {Array.from({ length: 4 }).map((_, i) => <SkeletonCard key={i} />)}
      </div>
    </div>
  )
}
