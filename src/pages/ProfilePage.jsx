import { useState, useRef } from 'react'
import { Camera, Copy, ExternalLink, ListMusic, User, Check, AlertCircle, Plus } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '@/context/AuthContext.jsx'
import { usePlaylists, useDeletePlaylist, useSyncPlaylist } from '@/hooks/usePlaylists.js'
import Card from '@/components/ui/Card.jsx'
import Button from '@/components/ui/Button.jsx'
import Badge from '@/components/ui/Badge.jsx'
import Input from '@/components/ui/Input.jsx'
import EmptyState from '@/components/ui/EmptyState.jsx'
import Skeleton from '@/components/ui/Skeleton.jsx'
import { SkeletonCard } from '@/components/ui/Skeleton.jsx'
import ImportModal from '@/components/shared/ImportModal.jsx'
import EditPlaylistModal from '@/components/shared/EditPlaylistModal.jsx'
import PlaylistCard from '@/components/shared/PlaylistCard.jsx'

export default function ProfilePage() {
  const { profile, loading, updateProfile, uploadAvatar, user } = useAuth()
  const navigate = useNavigate()
  const { data: playlists = [], isLoading: playlistsLoading } = usePlaylists(user?.id)
  const deleteMutation = useDeletePlaylist()
  const syncMutation   = useSyncPlaylist()

  const [editing, setEditing]         = useState(false)
  const [form, setForm]               = useState({})
  const [saving, setSaving]           = useState(false)
  const [saveError, setSaveError]     = useState('')
  const [saved, setSaved]             = useState(false)
  const [avatarUploading, setAvatarUploading] = useState(false)
  const [copied, setCopied]           = useState(false)
  const [importOpen, setImportOpen]   = useState(false)
  const [editingPlaylist, setEditingPlaylist] = useState(null)
  const fileInputRef = useRef(null)

  if (loading) return <ProfileSkeleton />
  if (!profile) return null

  const profileUrl = `tunelink.app/u/${profile.username}`
  const totalSongs = playlists.reduce((s, p) => s + (p.song_count || 0), 0)

  const handleCopyLink = () => {
    navigator.clipboard.writeText(`https://${profileUrl}`).catch(() => {})
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  const startEditing = () => {
    setForm({ display_name: profile.display_name || '', username: profile.username || '', bio: profile.bio || '' })
    setSaveError('')
    setEditing(true)
  }

  const handleSave = async (e) => {
    e.preventDefault()
    setSaving(true); setSaveError('')
    try {
      await updateProfile({ display_name: form.display_name.trim(), username: form.username.trim().toLowerCase(), bio: form.bio.trim() })
      setEditing(false); setSaved(true)
      setTimeout(() => setSaved(false), 2500)
    } catch (err) {
      setSaveError(err.message || 'Could not save. Please try again.')
    } finally {
      setSaving(false)
    }
  }

  const handleAvatarChange = async (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    if (!file.type.startsWith('image/')) return
    if (file.size > 3 * 1024 * 1024) { alert('Image must be under 3 MB'); return }
    setAvatarUploading(true)
    try { await uploadAvatar(file) }
    catch (err) { alert(err.message || 'Upload failed') }
    finally { setAvatarUploading(false); e.target.value = '' }
  }

  const handleDelete = async (playlist) => {
    if (!window.confirm(`Delete "${playlist.title}"?`)) return
    await deleteMutation.mutateAsync({ playlistId: playlist.id, ownerId: user.id })
  }

  const handleSync = async (playlist) => {
    try {
      await syncMutation.mutateAsync({ playlistId: playlist.id, youtubeId: playlist.youtube_id, ownerId: user.id })
    } catch (err) {
      alert(`Sync failed: ${err.message}`)
    }
  }

  return (
    <div style={{ maxWidth: 800, margin: '0 auto' }}>
      <div style={{ marginBottom: '28px' }}>
        <h1 style={{ fontSize: '1.8rem', fontWeight: 700, letterSpacing: '-0.02em', color: 'var(--color-text-primary)', marginBottom: '6px' }}>My Profile</h1>
        <p style={{ fontSize: '0.9rem', color: 'var(--color-text-secondary)' }}>Manage how others see you on TuneLink</p>
      </div>

      {/* Profile card */}
      <Card padding="28px" style={{ marginBottom: '28px' }}>
        <div className="profile-header" style={{ display: 'flex', gap: '24px', alignItems: 'flex-start', flexWrap: 'wrap' }}>
          {/* Avatar */}
          <div style={{ position: 'relative', flexShrink: 0 }}>
            <div className="profile-avatar" style={{ width: 88, height: 88, borderRadius: 'var(--radius-full)', background: 'var(--color-accent-dim)', border: '2px solid var(--color-accent)', display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden', opacity: avatarUploading ? 0.5 : 1, transition: 'opacity var(--transition-fast)' }}>
              {profile.avatar_url ? <img src={profile.avatar_url} alt={profile.display_name} style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : <User size={36} color="var(--color-accent-light)" />}
            </div>
            <button onClick={() => fileInputRef.current?.click()} disabled={avatarUploading}
              style={{ position: 'absolute', bottom: 0, right: 0, width: 28, height: 28, borderRadius: 'var(--radius-full)', background: 'var(--color-accent)', border: '2px solid var(--color-bg-surface)', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: avatarUploading ? 'not-allowed' : 'pointer', transition: 'background var(--transition-fast)' }}
              onMouseEnter={e => { if (!avatarUploading) e.currentTarget.style.background = 'var(--color-accent-hover)' }}
              onMouseLeave={e => { e.currentTarget.style.background = 'var(--color-accent)' }}
            >
              <Camera size={13} color="white" />
            </button>
            <input ref={fileInputRef} type="file" accept="image/*" style={{ display: 'none' }} onChange={handleAvatarChange} />
          </div>

          {/* Info / Edit */}
          <div style={{ flex: 1, minWidth: 200 }}>
            {!editing ? (
              <>
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '4px', flexWrap: 'wrap' }}>
                  <h2 style={{ fontSize: '1.2rem', fontWeight: 600, color: 'var(--color-text-primary)' }}>{profile.display_name || profile.username}</h2>
                  <Badge variant="default">@{profile.username}</Badge>
                  {saved && <Badge variant="success"><Check size={11} /> Saved</Badge>}
                </div>
                <p style={{ fontSize: '0.875rem', color: 'var(--color-text-muted)', marginBottom: '16px', lineHeight: 1.5 }}>{profile.bio || 'No bio yet.'}</p>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '7px 12px', background: 'var(--color-bg-elevated)', border: '1px solid var(--color-border)', borderRadius: 'var(--radius-md)', fontSize: '0.8rem', color: 'var(--color-text-secondary)' }}>
                    <ExternalLink size={13} color="var(--color-text-muted)" />{profileUrl}
                  </div>
                  <Button variant="ghost" size="sm" onClick={handleCopyLink}>
                    {copied ? <><Check size={13} /> Copied!</> : <><Copy size={13} /> Copy link</>}
                  </Button>
                  <Button variant="ghost" size="sm" onClick={startEditing}>Edit profile</Button>
                </div>
              </>
            ) : (
              <form onSubmit={handleSave} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                {saveError && <div style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '10px 12px', background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.3)', borderRadius: 'var(--radius-md)' }}><AlertCircle size={14} color="var(--color-danger)" /><span style={{ fontSize: '0.8rem', color: '#FCA5A5' }}>{saveError}</span></div>}
                <Input label="Display name" value={form.display_name} onChange={e => setForm(f => ({ ...f, display_name: e.target.value }))} disabled={saving} />
                <Input label="Username" value={form.username} onChange={e => setForm(f => ({ ...f, username: e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, '') }))} disabled={saving} />
                <div>
                  <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 500, color: 'var(--color-text-secondary)', marginBottom: '6px' }}>Bio</label>
                  <textarea value={form.bio} onChange={e => setForm(f => ({ ...f, bio: e.target.value }))} maxLength={200} rows={3} disabled={saving}
                    style={{ width: '100%', padding: '11px 12px', background: 'var(--color-bg-elevated)', border: '1px solid var(--color-border-strong)', borderRadius: 'var(--radius-md)', color: 'var(--color-text-primary)', fontSize: '0.875rem', fontFamily: 'var(--font-sans)', outline: 'none', resize: 'vertical', minHeight: 80 }}
                    onFocus={e => (e.target.style.borderColor = 'var(--color-accent)')}
                    onBlur={e => (e.target.style.borderColor = 'var(--color-border-strong)')}
                  />
                </div>
                <div style={{ display: 'flex', gap: '8px' }}>
                  <Button type="submit" size="sm" disabled={saving}>{saving ? 'Saving…' : 'Save changes'}</Button>
                  <Button type="button" variant="ghost" size="sm" onClick={() => setEditing(false)} disabled={saving}>Cancel</Button>
                </div>
              </form>
            )}
          </div>
        </div>

        {/* Stats */}
        <div style={{ display: 'flex', gap: '24px', marginTop: '24px', paddingTop: '20px', borderTop: '1px solid var(--color-border)' }}>
          <Stat label="Playlists" value={playlists.length} />
          <Stat label="Songs" value={totalSongs} />
        </div>
      </Card>

      {/* Playlists section */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px', gap: 12 }}>
        <h2 style={{ fontSize: '1.1rem', fontWeight: 600, color: 'var(--color-text-primary)' }}>Your playlists</h2>
        <Button size="sm" onClick={() => setImportOpen(true)}><Plus size={13} /> Import</Button>
      </div>

      {playlistsLoading ? (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: '16px' }}>
          {Array.from({ length: 4 }).map((_, i) => <SkeletonCard key={i} />)}
        </div>
      ) : playlists.length === 0 ? (
        <EmptyState icon={ListMusic} title="No playlists yet" description="Import a YouTube playlist to start building your profile."
          action={<Button size="sm" onClick={() => setImportOpen(true)}>Import playlist</Button>}
        />
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: '16px' }}>
          {playlists.map(pl => (
            <PlaylistCard key={pl.id} playlist={pl} isOwner onEdit={() => setEditingPlaylist(pl)} onSync={() => handleSync(pl)} onDelete={() => handleDelete(pl)} />
          ))}
        </div>
      )}

      <ImportModal isOpen={importOpen} onClose={() => setImportOpen(false)} onSuccess={() => setImportOpen(false)} />
      <EditPlaylistModal playlist={editingPlaylist} onClose={() => setEditingPlaylist(null)} />
    </div>
  )
}

function Stat({ label, value }) {
  return (
    <div>
      <p style={{ fontSize: '1.3rem', fontWeight: 700, color: 'var(--color-text-primary)', lineHeight: 1 }}>{value}</p>
      <p style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)', marginTop: '3px' }}>{label}</p>
    </div>
  )
}

function ProfileSkeleton() {
  return (
    <div style={{ maxWidth: 800, margin: '0 auto' }}>
      <div style={{ marginBottom: '28px' }}>
        <Skeleton height="28px" width="160px" style={{ marginBottom: 8 }} />
        <Skeleton height="16px" width="240px" />
      </div>
      <div style={{ background: 'var(--color-bg-surface)', border: '1px solid var(--color-border)', borderRadius: 'var(--radius-lg)', padding: '28px' }}>
        <div style={{ display: 'flex', gap: '24px' }}>
          <Skeleton width="88px" height="88px" borderRadius="50%" />
          <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '10px' }}>
            <Skeleton height="20px" width="160px" />
            <Skeleton height="14px" width="280px" />
            <Skeleton height="14px" width="200px" />
          </div>
        </div>
      </div>
    </div>
  )
}
