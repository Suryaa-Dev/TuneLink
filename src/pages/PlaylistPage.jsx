import { useState, useMemo } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import {
  Play, Pause, RefreshCw, Search, Lock, Globe, Users,
  ArrowLeft, Edit2, Loader2, CheckCircle2, AlertTriangle, Music2, UserPlus, MessageSquare,
} from 'lucide-react'
import { useAuth } from '@/context/AuthContext.jsx'
import { usePlayer } from '@/context/PlayerContext.jsx'
import { usePlaylist, useSyncPlaylist } from '@/hooks/usePlaylists.js'
import { formatDuration } from '@/lib/youtube.js'
import Badge from '@/components/ui/Badge.jsx'
import Button from '@/components/ui/Button.jsx'
import EmptyState from '@/components/ui/EmptyState.jsx'
import Skeleton from '@/components/ui/Skeleton.jsx'
import EditPlaylistModal from '@/components/shared/EditPlaylistModal.jsx'
import SendInviteModal from '@/components/shared/SendInviteModal.jsx'
import SongCommentDrawer from '@/components/shared/SongCommentDrawer.jsx'

const VIS_CONFIG = {
  private:     { label: 'Private',     variant: 'danger',  Icon: Lock },
  invite_only: { label: 'Invite only', variant: 'warning', Icon: Users },
  public:      { label: 'Public',      variant: 'success', Icon: Globe },
}

export default function PlaylistPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { user } = useAuth()
  const { state: playerState, actions: playerActions, currentSong } = usePlayer()

  const { data: playlist, isLoading, isError } = usePlaylist(id)
  const syncMutation = useSyncPlaylist()

  const [query, setQuery]           = useState('')
  const [editOpen, setEditOpen]     = useState(false)
  const [inviteOpen, setInviteOpen] = useState(false)
  const [commentSong, setCommentSong] = useState(null)
  const [syncMsg, setSyncMsg]       = useState({ text: '', type: '' })

  const isOwner = playlist?.owner_id === user?.id

  // Filter songs by search query
  const filteredSongs = useMemo(() => {
    const all = playlist?.songs || []
    if (!query.trim()) return all
    const q = query.toLowerCase()
    return all.filter(s =>
      s.title.toLowerCase().includes(q) ||
      (s.channel_name || '').toLowerCase().includes(q)
    )
  }, [playlist?.songs, query])

  const totalDuration = useMemo(() => {
    const secs = (playlist?.songs || []).reduce((s, song) => s + (song.duration_seconds || 0), 0)
    return formatDuration(secs)
  }, [playlist?.songs])

  // ── Playback helpers ─────────────────────────────────────
  const songs = playlist?.songs || []

  /** True if THIS playlist is the active queue */
  const isActivePlaylist = songs.length > 0 && currentSong && songs.some(s => s.id === currentSong.id)
  const isPlaylistPlaying = isActivePlaylist && playerState.status === 'playing'

  const handlePlayAll = () => {
    if (songs.length === 0) return
    if (isActivePlaylist) {
      playerActions.togglePlay()
    } else {
      playerActions.loadQueue(songs, 0, { playlistId: playlist.id, ownerId: playlist.owner_id })
    }
  }

  const handlePlaySong = (song) => {
    // If same playlist is already loaded, just jump to that index
    if (isActivePlaylist) {
      const idx = songs.findIndex(s => s.id === song.id)
      if (idx !== -1) {
        playerActions.playAt(idx)
        return
      }
    }
    // Otherwise load the full playlist queue starting from this song
    const startIdx = songs.findIndex(s => s.id === song.id)
    playerActions.loadQueue(songs, startIdx >= 0 ? startIdx : 0, { playlistId: playlist.id, ownerId: playlist.owner_id })
  }

  // ── Sync ─────────────────────────────────────────────────
  const handleSync = async () => {
    if (!playlist) return
    setSyncMsg({ text: 'Syncing…', type: 'info' })
    try {
      const result = await syncMutation.mutateAsync({
        playlistId: playlist.id,
        youtubeId:  playlist.youtube_id,
        ownerId:    user.id,
      })
      setSyncMsg({
        text: `Up to date · +${result.added} added · ${result.removed} removed`,
        type: 'success',
      })
      setTimeout(() => setSyncMsg({ text: '', type: '' }), 5000)
    } catch (err) {
      setSyncMsg({ text: `Sync failed: ${err.message}`, type: 'error' })
      setTimeout(() => setSyncMsg({ text: '', type: '' }), 6000)
    }
  }

  // ── Loading ───────────────────────────────────────────────
  if (isLoading) return <PlaylistSkeleton />

  // ── Error / Not found ─────────────────────────────────────
  if (isError || !playlist) {
    return (
      <div style={{ maxWidth: 900, margin: '0 auto', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '20px', padding: '80px 24px', textAlign: 'center' }}>
        <AlertTriangle size={32} color="var(--color-text-muted)" />
        <h1 style={{ fontSize: '1.3rem', fontWeight: 700 }}>Playlist not found</h1>
        <p style={{ color: 'var(--color-text-muted)', fontSize: '0.9rem' }}>This playlist doesn't exist or you don't have access.</p>
        <Button variant="ghost" size="sm" onClick={() => navigate('/dashboard')}><ArrowLeft size={14} /> Back to library</Button>
      </div>
    )
  }

  const vis = VIS_CONFIG[playlist.visibility] || VIS_CONFIG.private
  const VisIcon = vis.Icon

  return (
    <div style={{ maxWidth: 900, margin: '0 auto' }}>
      {/* Back nav */}
      <button
        onClick={() => navigate('/dashboard')}
        style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', background: 'none', border: 'none', color: 'var(--color-text-muted)', cursor: 'pointer', fontSize: '0.85rem', fontFamily: 'var(--font-sans)', marginBottom: '24px', padding: '4px 0', transition: 'color var(--transition-fast)' }}
        onMouseEnter={e => (e.currentTarget.style.color = 'var(--color-text-primary)')}
        onMouseLeave={e => (e.currentTarget.style.color = 'var(--color-text-muted)')}
      >
        <ArrowLeft size={15} /> Library
      </button>

      {/* Hero */}
      <div className="playlist-hero" style={{ display: 'flex', gap: '28px', alignItems: 'flex-end', marginBottom: '32px', flexWrap: 'wrap' }}>
        {/* Cover */}
        <div className="playlist-cover" style={{ width: 180, height: 180, borderRadius: 'var(--radius-lg)', background: 'var(--color-bg-surface)', border: '1px solid var(--color-border)', overflow: 'hidden', flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: 'var(--shadow-lg)', position: 'relative' }}>
          {playlist.thumbnail_url ? (
            <img src={playlist.thumbnail_url} alt={playlist.title} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
          ) : (
            <div style={{ width: '100%', height: '100%', background: 'linear-gradient(135deg, var(--color-accent-dim) 0%, var(--color-bg-elevated) 100%)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <Music2 size={40} color="var(--color-text-muted)" />
            </div>
          )}
          {/* Playing indicator overlay */}
          {isActivePlaylist && (
            <div style={{ position: 'absolute', bottom: 8, right: 8, background: 'var(--color-accent)', borderRadius: 'var(--radius-full)', width: 24, height: 24, display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: 'var(--shadow-accent)' }}>
              {isPlaylistPlaying
                ? <Pause size={11} fill="white" color="white" />
                : <Play size={11} fill="white" color="white" />
              }
            </div>
          )}
        </div>

        {/* Meta */}
        <div style={{ flex: 1, minWidth: 200 }}>
          <Badge variant={vis.variant} style={{ marginBottom: '10px' }}><VisIcon size={11} /> {vis.label}</Badge>
          <h1 style={{ fontSize: 'clamp(1.4rem, 3vw, 2rem)', fontWeight: 700, letterSpacing: '-0.02em', color: 'var(--color-text-primary)', marginBottom: '8px', lineHeight: 1.2 }}>
            {playlist.title}
          </h1>
          {playlist.description && (
            <p style={{ fontSize: '0.875rem', color: 'var(--color-text-secondary)', marginBottom: '10px', lineHeight: 1.6, maxWidth: 480 }}>
              {playlist.description}
            </p>
          )}
          <p style={{ fontSize: '0.8rem', color: 'var(--color-text-muted)', marginBottom: '20px' }}>
            {playlist.song_count ?? 0} songs · {totalDuration}
            {playlist.synced_at && ` · Synced ${new Date(playlist.synced_at).toLocaleDateString()}`}
          </p>

          {/* Actions */}
          <div className="playlist-actions" style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', alignItems: 'center' }}>
            <Button onClick={handlePlayAll} disabled={songs.length === 0}>
              {isPlaylistPlaying
                ? <><Pause size={15} fill="white" /> Pause</>
                : <><Play size={15} fill="white" /> Play all</>
              }
            </Button>
            {isOwner && (
              <>
                <Button variant="ghost" onClick={handleSync} disabled={syncMutation.isPending}>
                  {syncMutation.isPending
                    ? <><Loader2 size={14} style={{ animation: 'spin 1s linear infinite' }} /> Syncing…</>
                    : <><RefreshCw size={14} /> Sync</>
                  }
                </Button>
                {playlist.visibility === 'invite_only' && (
                  <Button variant="ghost" size="sm" onClick={() => setInviteOpen(true)}>
                    <UserPlus size={14} /> Invite
                  </Button>
                )}
                <Button variant="ghost" size="sm" onClick={() => setEditOpen(true)}>
                  <Edit2 size={14} /> Edit
                </Button>
              </>
            )}
          </div>

          {/* Sync status */}
          {syncMsg.text && (
            <div style={{ marginTop: '12px', display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.8rem', color: syncMsg.type === 'error' ? 'var(--color-danger)' : syncMsg.type === 'success' ? '#4ADE80' : 'var(--color-text-muted)' }}>
              {syncMsg.type === 'success' && <CheckCircle2 size={14} />}
              {syncMsg.text}
            </div>
          )}
        </div>
      </div>

      {/* Search */}
      <div style={{ position: 'relative', marginBottom: '16px' }}>
        <Search size={15} color="var(--color-text-muted)" style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', pointerEvents: 'none' }} />
        <input
          placeholder={`Search in ${playlist.title}…`}
          value={query}
          onChange={e => setQuery(e.target.value)}
          style={{ width: '100%', padding: '10px 12px 10px 38px', background: 'var(--color-bg-surface)', border: '1px solid var(--color-border)', borderRadius: 'var(--radius-md)', color: 'var(--color-text-primary)', fontSize: '0.875rem', fontFamily: 'var(--font-sans)', outline: 'none', transition: 'border-color var(--transition-fast)' }}
          onFocus={e => (e.target.style.borderColor = 'var(--color-accent)')}
          onBlur={e => (e.target.style.borderColor = 'var(--color-border)')}
        />
      </div>

      {query && (
        <p style={{ fontSize: '0.8rem', color: 'var(--color-text-muted)', marginBottom: '10px' }}>
          {filteredSongs.length} result{filteredSongs.length !== 1 ? 's' : ''} for "{query}"
        </p>
      )}

      {/* Song list */}
      {filteredSongs.length === 0 ? (
        query ? (
          <EmptyState title="No results" description={`No songs match "${query}"`} />
        ) : (
          <EmptyState
            title="No songs yet"
            description="Sync with YouTube to load all songs from this playlist."
            action={isOwner && (
              <Button size="sm" variant="ghost" onClick={handleSync} disabled={syncMutation.isPending}>
                <RefreshCw size={14} /> Sync now
              </Button>
            )}
          />
        )
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1px' }}>
          {filteredSongs.map((song, idx) => (
            <SongRow
              key={song.id}
              song={song}
              index={idx + 1}
              isActive={currentSong?.id === song.id}
              isPlaying={currentSong?.id === song.id && playerState.status === 'playing'}
              isLoading={currentSong?.id === song.id && playerState.status === 'loading'}
              onPlay={() => handlePlaySong(song)}
              onComment={() => setCommentSong(song)}
            />
          ))}
        </div>
      )}

      <EditPlaylistModal playlist={editOpen ? playlist : null} onClose={() => setEditOpen(false)} />
      <SendInviteModal
        isOpen={inviteOpen}
        onClose={() => setInviteOpen(false)}
        preselectedPlaylistId={playlist?.id}
      />
      <SongCommentDrawer
        song={commentSong}
        playlistId={playlist?.id}
        ownerId={playlist?.owner_id}
        isOwner={isOwner}
        onClose={() => setCommentSong(null)}
      />
      <style>{`@keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }`}</style>
    </div>
  )
}

// ── SongRow ───────────────────────────────────────────────
function SongRow({ song, index, isActive, isPlaying, isLoading, onPlay, onComment }) {
  const [hovered, setHovered] = useState(false)
  const showPlayIcon = hovered || isActive

  return (
    <div
      className="playlist-song-row"
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: '14px',
        padding: '8px 10px',
        borderRadius: 'var(--radius-md)',
        cursor: 'pointer',
        background: isActive
          ? 'var(--color-accent-dim)'
          : hovered
            ? 'var(--color-bg-hover)'
            : 'transparent',
        transition: 'background var(--transition-fast)',
      }}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onClick={onPlay}
    >
      {/* Index / play icon */}
      <span className="playlist-song-index" style={{ width: 22, textAlign: 'right', fontSize: '0.8rem', color: isActive ? 'var(--color-accent-light)' : 'var(--color-text-muted)', flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'flex-end' }}>
        {isLoading ? (
          <Loader2 size={13} style={{ animation: 'spin 1s linear infinite', color: 'var(--color-accent-light)' }} />
        ) : showPlayIcon ? (
          isPlaying
            ? <Pause size={13} fill="var(--color-accent-light)" color="var(--color-accent-light)" />
            : <Play size={13} fill={isActive ? 'var(--color-accent-light)' : 'var(--color-text-primary)'} color={isActive ? 'var(--color-accent-light)' : 'var(--color-text-primary)'} />
        ) : (
          <span style={{ color: isActive ? 'var(--color-accent-light)' : 'var(--color-text-muted)' }}>{index}</span>
        )}
      </span>

      {/* Thumbnail */}
      <div style={{ width: 40, height: 40, borderRadius: 'var(--radius-sm)', overflow: 'hidden', flexShrink: 0, background: 'var(--color-bg-elevated)', position: 'relative' }}>
        {song.thumbnail_url
          ? <img src={song.thumbnail_url} alt={song.title} style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} loading="lazy" />
          : <div style={{ width: '100%', height: '100%', background: 'var(--color-bg-elevated)' }} />
        }
        {isActive && (
          <div style={{ position: 'absolute', inset: 0, background: 'rgba(124,58,237,0.3)', display: 'flex', alignItems: 'center', justifyContent: 'center' }} />
        )}
      </div>

      {/* Title + channel */}
      <div style={{ flex: 1, minWidth: 0 }}>
        <p style={{ fontSize: '0.875rem', fontWeight: 500, color: isActive ? 'var(--color-accent-light)' : 'var(--color-text-primary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
          {song.title}
        </p>
        <p style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
          {song.channel_name}
        </p>
      </div>

      {/* Duration + comment button */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexShrink: 0 }}>
        {/* Comment icon — always reserve space, only show on hover or active */}
        <button
          onClick={e => { e.stopPropagation(); onComment() }}
          title="Comments"
          style={{
            background: 'none', border: 'none', cursor: 'pointer', padding: '3px 4px',
            color: 'var(--color-text-muted)', display: 'flex', alignItems: 'center',
            borderRadius: 'var(--radius-sm)',
            opacity: hovered || isActive ? 1 : 0,
            transition: 'opacity var(--transition-fast), color var(--transition-fast)',
            pointerEvents: hovered || isActive ? 'all' : 'none',
          }}
          onMouseEnter={e => (e.currentTarget.style.color = 'var(--color-accent-light)')}
          onMouseLeave={e => (e.currentTarget.style.color = 'var(--color-text-muted)')}
        >
          <MessageSquare size={14} />
        </button>

        <span className="playlist-song-duration" style={{ fontSize: '0.75rem', color: isActive ? 'var(--color-accent-light)' : 'var(--color-text-muted)', fontVariantNumeric: 'tabular-nums', minWidth: 36, textAlign: 'right' }}>
          {formatDuration(song.duration_seconds)}
        </span>
      </div>
    </div>
  )
}

// ── Loading skeleton ──────────────────────────────────────
function PlaylistSkeleton() {
  return (
    <div style={{ maxWidth: 900, margin: '0 auto' }}>
      <Skeleton width="80px" height="14px" style={{ marginBottom: 24 }} />
      <div style={{ display: 'flex', gap: 28, marginBottom: 32, flexWrap: 'wrap' }}>
        <Skeleton width="180px" height="180px" borderRadius="var(--radius-lg)" />
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 12 }}>
          <Skeleton width="80px" height="20px" />
          <Skeleton width="60%" height="32px" />
          <Skeleton width="40%" height="14px" />
          <Skeleton width="160px" height="14px" />
          <div style={{ display: 'flex', gap: 10, marginTop: 8 }}>
            <Skeleton width="100px" height="36px" borderRadius="var(--radius-md)" />
            <Skeleton width="80px" height="36px" borderRadius="var(--radius-md)" />
          </div>
        </div>
      </div>
      <Skeleton height="40px" style={{ marginBottom: 16 }} />
      {Array.from({ length: 8 }).map((_, i) => (
        <div key={i} style={{ display: 'flex', gap: 14, padding: '8px 10px', alignItems: 'center' }}>
          <Skeleton width="22px" height="14px" />
          <Skeleton width="40px" height="40px" borderRadius="var(--radius-sm)" />
          <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 6 }}>
            <Skeleton height="14px" width={`${55 + (i * 7) % 35}%`} />
            <Skeleton height="12px" width="35%" />
          </div>
          <Skeleton width="36px" height="12px" />
        </div>
      ))}
    </div>
  )
}
