import { useState, useEffect, useRef } from 'react'
import { UserPlus, Search, X, Mail, AtSign, ChevronDown, Music2, Loader2, CheckCircle2 } from 'lucide-react'
import { useAuth } from '@/context/AuthContext.jsx'
import { useSendInvite, useSearchUser, useOwnerPlaylists } from '@/hooks/useInvites.js'
import Button from '@/components/ui/Button.jsx'

/**
 * SendInviteModal
 * ───────────────
 * Modal for inviting a user (by username or email) to one of the
 * inviter's playlists.
 *
 * Props:
 *   isOpen         {boolean}
 *   onClose        {fn}
 *   preselectedPlaylistId  {string|null} — pre-fill if opened from PlaylistPage
 *   preselectedUsername    {string|null} — pre-fill if opened from PublicProfilePage
 */
export default function SendInviteModal({ isOpen, onClose, preselectedPlaylistId = null, preselectedUsername = null }) {
  const { user } = useAuth()
  const sendMutation = useSendInvite()
  const { data: myPlaylists = [] } = useOwnerPlaylists(user?.id)

  // Form state
  const [targetType, setTargetType]     = useState('username') // 'username' | 'email'
  const [targetValue, setTargetValue]   = useState('')
  const [selectedUser, setSelectedUser] = useState(null) // resolved user obj
  const [playlistId, setPlaylistId]     = useState(preselectedPlaylistId || '')
  const [playlistOpen, setPlaylistOpen] = useState(false)
  const [error, setError]               = useState('')
  const [success, setSuccess]           = useState(false)

  const inputRef   = useRef(null)
  const dropRef    = useRef(null)

  // Username search
  const searchQuery = targetType === 'username' && !selectedUser ? targetValue : ''
  const { data: searchResults = [], isFetching: searching } = useSearchUser(searchQuery)

  // Pre-fill from props when opened
  useEffect(() => {
    if (!isOpen) return
    setTargetValue(preselectedUsername ? `@${preselectedUsername}` : '')
    setPlaylistId(preselectedPlaylistId || '')
    setSelectedUser(null)
    setError('')
    setSuccess(false)
    setTimeout(() => inputRef.current?.focus(), 80)
  }, [isOpen, preselectedUsername, preselectedPlaylistId])

  // Close playlist dropdown when clicking outside
  useEffect(() => {
    if (!playlistOpen) return
    const handler = (e) => {
      if (dropRef.current && !dropRef.current.contains(e.target)) setPlaylistOpen(false)
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [playlistOpen])

  if (!isOpen) return null

  const selectedPlaylist = myPlaylists.find(p => p.id === playlistId)

  const handleSelectUser = (u) => {
    setSelectedUser(u)
    setTargetValue(`@${u.username}`)
  }

  const handleClearUser = () => {
    setSelectedUser(null)
    setTargetValue('')
    setTimeout(() => inputRef.current?.focus(), 50)
  }

  const handleSwitchType = (type) => {
    setTargetType(type)
    setTargetValue('')
    setSelectedUser(null)
    setError('')
    setTimeout(() => inputRef.current?.focus(), 50)
  }

  const handleSubmit = async () => {
    setError('')
    if (!playlistId) { setError('Please select a playlist.'); return }

    const val = targetType === 'username'
      ? (selectedUser?.username || targetValue.replace(/^@/, '').trim())
      : targetValue.trim()

    if (!val) {
      setError(targetType === 'username' ? 'Enter a username.' : 'Enter an email address.')
      return
    }

    try {
      await sendMutation.mutateAsync({
        playlistId,
        inviterId: user.id,
        target: { type: targetType, value: val },
      })
      setSuccess(true)
      setTimeout(() => {
        setSuccess(false)
        onClose()
      }, 1600)
    } catch (e) {
      setError(e.message)
    }
  }

  const showDropdown = targetType === 'username' && !selectedUser && searchQuery.length >= 2

  return (
    <>
      {/* Backdrop */}
      <div
        onClick={onClose}
        style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.7)', backdropFilter: 'blur(4px)', zIndex: 50 }}
      />

      {/* Dialog */}
      <div
        style={{
          position: 'fixed', top: '50%', left: '50%',
          transform: 'translate(-50%, -50%)',
          background: 'var(--color-bg-surface)',
          border: '1px solid var(--color-border-strong)',
          borderRadius: 'var(--radius-xl)',
          padding: '28px',
          width: '100%', maxWidth: 440,
          zIndex: 51,
          boxShadow: 'var(--shadow-lg)',
        }}
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '24px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <div style={{ width: 36, height: 36, borderRadius: 'var(--radius-md)', background: 'var(--color-accent-dim)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <UserPlus size={17} color="var(--color-accent-light)" />
            </div>
            <div>
              <h2 style={{ fontSize: '1rem', fontWeight: 700, color: 'var(--color-text-primary)', lineHeight: 1.2 }}>Invite to playlist</h2>
              <p style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)' }}>Share access with a friend</p>
            </div>
          </div>
          <button
            onClick={onClose}
            style={{ background: 'none', border: 'none', color: 'var(--color-text-muted)', cursor: 'pointer', padding: '4px', borderRadius: 'var(--radius-sm)', display: 'flex', transition: 'color var(--transition-fast)' }}
            onMouseEnter={e => (e.currentTarget.style.color = 'var(--color-text-primary)')}
            onMouseLeave={e => (e.currentTarget.style.color = 'var(--color-text-muted)')}
          >
            <X size={18} />
          </button>
        </div>

        {/* Playlist selector */}
        <div style={{ marginBottom: '20px' }}>
          <label style={{ fontSize: '0.8rem', fontWeight: 500, color: 'var(--color-text-secondary)', display: 'block', marginBottom: '8px' }}>
            Playlist
          </label>
          <div ref={dropRef} style={{ position: 'relative' }}>
            <button
              onClick={() => setPlaylistOpen(o => !o)}
              style={{
                width: '100%', padding: '10px 12px',
                background: 'var(--color-bg-elevated)',
                border: `1px solid ${playlistId ? 'var(--color-border-strong)' : 'var(--color-border)'}`,
                borderRadius: 'var(--radius-md)',
                color: selectedPlaylist ? 'var(--color-text-primary)' : 'var(--color-text-muted)',
                fontSize: '0.875rem', fontFamily: 'var(--font-sans)',
                display: 'flex', alignItems: 'center', gap: '10px',
                cursor: 'pointer', textAlign: 'left',
                transition: 'border-color var(--transition-fast)',
              }}
            >
              {selectedPlaylist ? (
                <>
                  {selectedPlaylist.thumbnail_url
                    ? <img src={selectedPlaylist.thumbnail_url} style={{ width: 24, height: 24, borderRadius: 4, objectFit: 'cover' }} />
                    : <div style={{ width: 24, height: 24, borderRadius: 4, background: 'var(--color-accent-dim)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><Music2 size={12} color="var(--color-accent-light)" /></div>
                  }
                  <span style={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{selectedPlaylist.title}</span>
                </>
              ) : (
                <span style={{ flex: 1 }}>Select a playlist…</span>
              )}
              <ChevronDown size={15} style={{ flexShrink: 0, opacity: 0.5 }} />
            </button>

            {playlistOpen && (
              <div style={{
                position: 'absolute', top: '100%', left: 0, right: 0, marginTop: 4,
                background: 'var(--color-bg-elevated)',
                border: '1px solid var(--color-border-strong)',
                borderRadius: 'var(--radius-md)',
                boxShadow: 'var(--shadow-md)',
                zIndex: 10, maxHeight: 200, overflowY: 'auto',
              }}>
                {myPlaylists.length === 0 ? (
                  <div style={{ padding: '14px', fontSize: '0.85rem', color: 'var(--color-text-muted)', textAlign: 'center' }}>
                    No invite-only or private playlists
                  </div>
                ) : (
                  myPlaylists.map(pl => (
                    <button
                      key={pl.id}
                      onClick={() => { setPlaylistId(pl.id); setPlaylistOpen(false) }}
                      style={{
                        width: '100%', padding: '10px 12px',
                        background: pl.id === playlistId ? 'var(--color-accent-dim)' : 'transparent',
                        border: 'none',
                        display: 'flex', alignItems: 'center', gap: '10px',
                        color: 'var(--color-text-primary)', fontSize: '0.85rem',
                        cursor: 'pointer', textAlign: 'left', fontFamily: 'var(--font-sans)',
                        transition: 'background var(--transition-fast)',
                      }}
                      onMouseEnter={e => pl.id !== playlistId && (e.currentTarget.style.background = 'var(--color-bg-hover)')}
                      onMouseLeave={e => pl.id !== playlistId && (e.currentTarget.style.background = 'transparent')}
                    >
                      {pl.thumbnail_url
                        ? <img src={pl.thumbnail_url} style={{ width: 28, height: 28, borderRadius: 4, objectFit: 'cover' }} />
                        : <div style={{ width: 28, height: 28, borderRadius: 4, background: 'var(--color-accent-dim)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><Music2 size={13} color="var(--color-accent-light)" /></div>
                      }
                      <span style={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{pl.title}</span>
                    </button>
                  ))
                )}
              </div>
            )}
          </div>
        </div>

        {/* Target type toggle */}
        <div style={{ marginBottom: '12px' }}>
          <label style={{ fontSize: '0.8rem', fontWeight: 500, color: 'var(--color-text-secondary)', display: 'block', marginBottom: '8px' }}>
            Invite by
          </label>
          <div style={{ display: 'flex', gap: '8px' }}>
            {[
              { type: 'username', icon: AtSign, label: 'Username' },
              { type: 'email',    icon: Mail,   label: 'Email' },
            ].map(({ type, icon: Icon, label }) => (
              <button
                key={type}
                onClick={() => handleSwitchType(type)}
                style={{
                  flex: 1, padding: '8px',
                  background: targetType === type ? 'var(--color-accent-dim)' : 'var(--color-bg-elevated)',
                  border: `1px solid ${targetType === type ? 'rgba(124,58,237,0.4)' : 'var(--color-border)'}`,
                  borderRadius: 'var(--radius-md)',
                  color: targetType === type ? 'var(--color-accent-light)' : 'var(--color-text-secondary)',
                  fontSize: '0.82rem', fontWeight: 500, fontFamily: 'var(--font-sans)',
                  cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px',
                  transition: 'all var(--transition-fast)',
                }}
              >
                <Icon size={13} /> {label}
              </button>
            ))}
          </div>
        </div>

        {/* Input + user search */}
        <div style={{ position: 'relative', marginBottom: '20px' }}>
          {selectedUser ? (
            // Selected user chip
            <div style={{
              display: 'flex', alignItems: 'center', gap: '10px',
              padding: '9px 12px',
              background: 'var(--color-accent-dim)',
              border: '1px solid rgba(124,58,237,0.35)',
              borderRadius: 'var(--radius-md)',
            }}>
              <UserAvatar user={selectedUser} size={26} />
              <div style={{ flex: 1 }}>
                <span style={{ fontSize: '0.875rem', fontWeight: 500, color: 'var(--color-text-primary)' }}>
                  {selectedUser.display_name || selectedUser.username}
                </span>
                <span style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)', marginLeft: 6 }}>
                  @{selectedUser.username}
                </span>
              </div>
              <button onClick={handleClearUser} style={{ background: 'none', border: 'none', color: 'var(--color-text-muted)', cursor: 'pointer', display: 'flex', padding: '2px' }}>
                <X size={15} />
              </button>
            </div>
          ) : (
            <>
              <div style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', pointerEvents: 'none', color: 'var(--color-text-muted)' }}>
                {targetType === 'username' ? <AtSign size={15} /> : <Mail size={15} />}
              </div>
              <input
                ref={inputRef}
                value={targetValue}
                onChange={e => { setTargetValue(e.target.value); setError('') }}
                onKeyDown={e => e.key === 'Enter' && handleSubmit()}
                placeholder={targetType === 'username' ? '@username' : 'friend@email.com'}
                style={{
                  width: '100%', padding: '10px 12px 10px 36px',
                  background: 'var(--color-bg-elevated)',
                  border: `1px solid ${error ? 'var(--color-danger)' : 'var(--color-border-strong)'}`,
                  borderRadius: 'var(--radius-md)',
                  color: 'var(--color-text-primary)', fontSize: '0.875rem',
                  fontFamily: 'var(--font-sans)', outline: 'none',
                  transition: 'border-color var(--transition-fast)',
                }}
                onFocus={e => (e.target.style.borderColor = error ? 'var(--color-danger)' : 'var(--color-accent)')}
                onBlur={e => (e.target.style.borderColor = error ? 'var(--color-danger)' : 'var(--color-border-strong)')}
              />
              {searching && (
                <div style={{ position: 'absolute', right: 12, top: '50%', transform: 'translateY(-50%)', color: 'var(--color-text-muted)' }}>
                  <Loader2 size={14} style={{ animation: 'spin 1s linear infinite' }} />
                </div>
              )}
            </>
          )}

          {/* Username search dropdown */}
          {showDropdown && searchResults.length > 0 && (
            <div style={{
              position: 'absolute', top: '100%', left: 0, right: 0, marginTop: 4,
              background: 'var(--color-bg-elevated)',
              border: '1px solid var(--color-border-strong)',
              borderRadius: 'var(--radius-md)',
              boxShadow: 'var(--shadow-md)',
              zIndex: 10, overflow: 'hidden',
            }}>
              {searchResults.map(u => (
                <button
                  key={u.id}
                  onMouseDown={() => handleSelectUser(u)}
                  style={{
                    width: '100%', padding: '10px 12px',
                    background: 'transparent', border: 'none',
                    display: 'flex', alignItems: 'center', gap: '10px',
                    cursor: 'pointer', textAlign: 'left', fontFamily: 'var(--font-sans)',
                    transition: 'background var(--transition-fast)',
                  }}
                  onMouseEnter={e => (e.currentTarget.style.background = 'var(--color-bg-hover)')}
                  onMouseLeave={e => (e.currentTarget.style.background = 'transparent')}
                >
                  <UserAvatar user={u} size={30} />
                  <div>
                    <p style={{ fontSize: '0.875rem', fontWeight: 500, color: 'var(--color-text-primary)' }}>
                      {u.display_name || u.username}
                    </p>
                    <p style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)' }}>@{u.username}</p>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Error */}
        {error && (
          <p style={{ fontSize: '0.8rem', color: 'var(--color-danger)', marginBottom: '14px', marginTop: '-10px' }}>
            {error}
          </p>
        )}

        {/* Actions */}
        <div style={{ display: 'flex', gap: '10px' }}>
          <Button variant="ghost" style={{ flex: 1 }} onClick={onClose} disabled={sendMutation.isPending}>
            Cancel
          </Button>
          <Button style={{ flex: 2 }} onClick={handleSubmit} disabled={sendMutation.isPending || success}>
            {success
              ? <><CheckCircle2 size={15} /> Invited!</>
              : sendMutation.isPending
                ? <><Loader2 size={15} style={{ animation: 'spin 1s linear infinite' }} /> Sending…</>
                : <><UserPlus size={15} /> Send invite</>
            }
          </Button>
        </div>
      </div>

      <style>{`@keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }`}</style>
    </>
  )
}

/** Small inline user avatar */
function UserAvatar({ user, size = 32 }) {
  return (
    <div style={{
      width: size, height: size, borderRadius: '50%',
      background: 'var(--color-accent-dim)',
      border: '1px solid rgba(124,58,237,0.3)',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      overflow: 'hidden', flexShrink: 0,
    }}>
      {user.avatar_url
        ? <img src={user.avatar_url} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
        : <span style={{ fontSize: size * 0.38, fontWeight: 600, color: 'var(--color-accent-light)' }}>
            {(user.display_name || user.username || '?')[0].toUpperCase()}
          </span>
      }
    </div>
  )
}
