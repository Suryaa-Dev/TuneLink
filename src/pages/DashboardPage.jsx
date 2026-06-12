import { useState } from 'react'
import { Plus, ListMusic, Users, User } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '@/context/AuthContext.jsx'
import { usePlaylists, useDeletePlaylist, useSyncPlaylist, useInvitedPlaylists } from '@/hooks/usePlaylists.js'
import { SkeletonCard } from '@/components/ui/Skeleton.jsx'
import EmptyState from '@/components/ui/EmptyState.jsx'
import Button from '@/components/ui/Button.jsx'
import ImportModal from '@/components/shared/ImportModal.jsx'
import EditPlaylistModal from '@/components/shared/EditPlaylistModal.jsx'
import PlaylistCard from '@/components/shared/PlaylistCard.jsx'

export default function DashboardPage() {
  const { profile, user } = useAuth()
  const navigate = useNavigate()

  const { data: playlists = [],        isLoading }         = usePlaylists(user?.id)
  const { data: invitedPlaylists = [], isLoading: loadingInvited } = useInvitedPlaylists(user?.id)
  const deleteMutation = useDeletePlaylist()
  const syncMutation   = useSyncPlaylist()

  const [importOpen,       setImportOpen]       = useState(false)
  const [editingPlaylist,  setEditingPlaylist]  = useState(null)
  const [syncMsg,          setSyncMsg]          = useState('')

  const hour     = new Date().getHours()
  const greeting = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening'
  const name     = profile?.display_name || profile?.username || ''

  const totalSongs = playlists.reduce((s, p) => s + (p.song_count || 0), 0)

  const handleDelete = async (playlist) => {
    if (!window.confirm(`Delete "${playlist.title}"? This cannot be undone.`)) return
    await deleteMutation.mutateAsync({ playlistId: playlist.id, ownerId: user.id })
  }

  const handleSync = async (playlist) => {
    setSyncMsg('')
    try {
      const result = await syncMutation.mutateAsync({
        playlistId: playlist.id,
        youtubeId:  playlist.youtube_id,
        ownerId:    user.id,
      })
      setSyncMsg(`Synced "${playlist.title}": +${result.added} added, ${result.removed} removed`)
      setTimeout(() => setSyncMsg(''), 4000)
    } catch (err) {
      setSyncMsg(`Sync failed: ${err.message}`)
      setTimeout(() => setSyncMsg(''), 5000)
    }
  }

  const handleImportSuccess = (playlist) => {
    setImportOpen(false)
    navigate(`/playlist/${playlist.id}`)
  }

  return (
    <div style={{ maxWidth: 1100, margin: '0 auto' }}>

      {/* ── Page header ──────────────────────────────────── */}
      <div className="dashboard-header" style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: '25px', gap: '16px', flexWrap: 'wrap' }}>
        <div>
          <h1 style={{ fontSize: '1.8rem', fontWeight: 700, letterSpacing: '-0.02em', color: 'var(--color-text-primary)', marginBottom: '6px' }}>
            {name ? `${greeting}, ${name} 👋` : 'Your Library'}
          </h1>
          <p style={{ fontSize: '0.9rem', color: 'var(--color-text-secondary)' }}>
            {playlists.length > 0
              ? `${playlists.length} playlist${playlists.length !== 1 ? 's' : ''} · ${totalSongs} songs`
              : 'All your playlists in one place'}
            {invitedPlaylists.length > 0 && ` · ${invitedPlaylists.length} shared with you`}
          </p>
        </div>
        <Button onClick={() => setImportOpen(true)} style={{ flexShrink: 0 }}>
          <Plus size={16} /> Import playlist
        </Button>
      </div>

      {/* Sync feedback */}
      {syncMsg && (
        <div style={{ marginBottom: '2px', padding: '10px 16px', background: syncMsg.includes('failed') ? 'rgba(239,68,68,0.1)' : 'rgba(34,197,94,0.1)', border: `1px solid ${syncMsg.includes('failed') ? 'rgba(239,68,68,0.3)' : 'rgba(34,197,94,0.3)'}`, borderRadius: 'var(--radius-md)', fontSize: '0.85rem', color: syncMsg.includes('failed') ? '#FCA5A5' : '#4ADE80' }}>
          {syncMsg}
        </div>
      )}

      {/* ── Shared with me ───────────────────────────────── */}
      <div style={{ marginTop: '2px', marginBottom:'20px' }}>
        <SectionHeader icon={Users} title="Shared with me" count={invitedPlaylists.length} />

        {loadingInvited ? (
          <PlaylistGrid>
            {Array.from({ length: 3 }).map((_, i) => <SkeletonCard key={i} />)}
          </PlaylistGrid>
        ) : invitedPlaylists.length === 0 ? (
          <EmptyState
            icon={Users}
            title="Nothing shared yet"
            description="When someone invites you to one of their playlists and you accept, it appears here — ready to play."
          />
        ) : (
          <PlaylistGrid>
            {invitedPlaylists.map(pl => (
              <SharedPlaylistCard key={pl.id} playlist={pl} />
            ))}
          </PlaylistGrid>
        )}
      </div>

      {/* ── My library ───────────────────────────────────── */}
      <SectionHeader icon={ListMusic} title="My library" count={playlists.length} />

      {isLoading ? (
        <PlaylistGrid>
          {Array.from({ length: 6 }).map((_, i) => <SkeletonCard key={i} />)}
        </PlaylistGrid>
      ) : playlists.length === 0 ? (
        <EmptyState
          icon={ListMusic}
          title="No playlists yet"
          description="Import a YouTube playlist to get started. Paste any playlist URL and we'll fetch all the songs automatically."
          action={
            <Button onClick={() => setImportOpen(true)}>
              <Plus size={15} /> Import your first playlist
            </Button>
          }
        />
      ) : (
        <PlaylistGrid>
          {playlists.map(pl => (
            <PlaylistCard
              key={pl.id}
              playlist={pl}
              isOwner
              onEdit={() => setEditingPlaylist(pl)}
              onSync={() => handleSync(pl)}
              onDelete={() => handleDelete(pl)}
            />
          ))}
          {/* Add more card — mirrors PlaylistCard proportions (square cover + body) */}
          <button
            type="button"
            onClick={() => setImportOpen(true)}
            className="add-playlist-card"
          >
            <span className="add-playlist-card__cover">
              <Plus size={28} />
            </span>
            <span className="add-playlist-card__body">
              <span className="add-playlist-card__title">Import playlist</span>
              <span className="add-playlist-card__subtitle">From a YouTube URL</span>
            </span>
          </button>
        </PlaylistGrid>
      )}

      

      {/* Modals */}
      <ImportModal isOpen={importOpen} onClose={() => setImportOpen(false)} onSuccess={handleImportSuccess} />
      <EditPlaylistModal playlist={editingPlaylist} onClose={() => setEditingPlaylist(null)} />
    </div>
  )
}

// ── Section header ─────────────────────────────────────────
function SectionHeader({ icon: Icon, title, count }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: '9px', marginBottom: '18px' }}>
      <Icon size={16} color="var(--color-text-muted)" />
      <h2 style={{ fontSize: '1rem', fontWeight: 600, color: 'var(--color-text-primary)' }}>{title}</h2>
      {count > 0 && (
        <span style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)', background: 'var(--color-bg-elevated)', border: '1px solid var(--color-border)', borderRadius: 'var(--radius-full)', padding: '1px 8px' }}>
          {count}
        </span>
      )}
    </div>
  )
}

// ── Grid wrapper ───────────────────────────────────────────
function PlaylistGrid({ children }) {
  return (
    <div className="playlist-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: '20px' }}>
      {children}
    </div>
  )
}

// ── Shared playlist card (read-only, shows owner) ──────────
function SharedPlaylistCard({ playlist }) {
  const navigate = useNavigate()
  const owner    = playlist.owner

  return (
    <div
      onClick={() => navigate(`/playlist/${playlist.id}`)}
      style={{ background: 'var(--color-bg-surface)', border: '1px solid var(--color-border)', borderRadius: 'var(--radius-lg)', overflow: 'hidden', cursor: 'pointer', transition: 'border-color var(--transition-fast), transform var(--transition-fast)', position: 'relative' }}
      onMouseEnter={e => { e.currentTarget.style.borderColor = 'rgba(124,58,237,0.4)'; e.currentTarget.style.transform = 'translateY(-2px)' }}
      onMouseLeave={e => { e.currentTarget.style.borderColor = 'var(--color-border)'; e.currentTarget.style.transform = 'translateY(0)' }}
    >
      {/* Cover art */}
      <div style={{ width: '100%', aspectRatio: '1', background: 'var(--color-bg-elevated)', overflow: 'hidden', position: 'relative' }}>
        {playlist.thumbnail_url ? (
          <img src={playlist.thumbnail_url} alt={playlist.title} style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} loading="lazy" />
        ) : (
          <div style={{ width: '100%', height: '100%', background: 'linear-gradient(135deg, var(--color-accent-dim) 0%, var(--color-bg-elevated) 100%)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <ListMusic size={36} color="var(--color-text-muted)" />
          </div>
        )}

        {/* "Shared with me" pill */}
        <div style={{ position: 'absolute', top: 8, left: 8, display: 'flex', alignItems: 'center', gap: '5px', background: 'rgba(124,58,237,0.85)', backdropFilter: 'blur(4px)', borderRadius: 'var(--radius-full)', padding: '3px 9px', fontSize: '0.7rem', fontWeight: 600, color: 'white' }}>
          <Users size={10} /> Shared
        </div>
      </div>

      {/* Card body */}
      <div style={{ padding: '12px 14px' }}>
        <p style={{ fontSize: '0.9rem', fontWeight: 600, color: 'var(--color-text-primary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', marginBottom: '6px' }}>
          {playlist.title}
        </p>

        {/* Owner attribution */}
        {owner && (
          <Link
            to={`/u/${owner.username}`}
            onClick={e => e.stopPropagation()}
            style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', textDecoration: 'none', marginBottom: '4px' }}
          >
            {/* Mini avatar */}
            <div style={{ width: 18, height: 18, borderRadius: '50%', background: 'var(--color-accent-dim)', border: '1px solid rgba(124,58,237,0.3)', overflow: 'hidden', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
              {owner.avatar_url
                ? <img src={owner.avatar_url} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                : <User size={9} color="var(--color-accent-light)" />
              }
            </div>
            <span style={{ fontSize: '0.75rem', color: 'var(--color-accent-light)', fontWeight: 500 }}>
              @{owner.username}
            </span>
          </Link>
        )}

        <p style={{ fontSize: '0.72rem', color: 'var(--color-text-muted)' }}>
          {playlist.song_count ?? 0} songs
          {playlist.synced_at && ` · Synced ${timeAgo(playlist.synced_at)}`}
        </p>
      </div>
    </div>
  )
}

function timeAgo(isoString) {
  const diff  = Date.now() - new Date(isoString).getTime()
  const mins  = Math.floor(diff / 60000)
  if (mins < 1)   return 'just now'
  if (mins < 60)  return `${mins}m ago`
  const hours = Math.floor(mins / 60)
  if (hours < 24) return `${hours}h ago`
  const days  = Math.floor(hours / 24)
  if (days < 30)  return `${days}d ago`
  return new Date(isoString).toLocaleDateString()
}
