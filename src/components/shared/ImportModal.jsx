import { useState } from 'react'
import { Link2, X, Loader2, CheckCircle2, AlertCircle, Lock, Globe, Users } from 'lucide-react'
import { useAuth } from '@/context/AuthContext.jsx'
import { useImportPlaylist } from '@/hooks/usePlaylists.js'
import { extractPlaylistId } from '@/lib/youtube.js'
import Button from '@/components/ui/Button.jsx'
import Input from '@/components/ui/Input.jsx'

/**
 * ImportModal
 * ───────────
 * Overlay modal for importing a YouTube playlist by URL.
 * States: idle → validating → importing → done | error
 *
 * Props:
 *   isOpen   {boolean}
 *   onClose  {() => void}
 *   onSuccess {(playlist) => void}  — called after successful import
 */

const VISIBILITY_OPTIONS = [
  { value: 'private',     label: 'Private',     icon: Lock,  desc: 'Only you can see this' },
  { value: 'invite_only', label: 'Invite only',  icon: Users, desc: 'Invited users only' },
  { value: 'public',      label: 'Public',       icon: Globe, desc: 'Visible to everyone' },
]

export default function ImportModal({ isOpen, onClose, onSuccess }) {
  const { user } = useAuth()
  const importMutation = useImportPlaylist()

  const [url, setUrl]             = useState('')
  const [visibility, setVisibility] = useState('private')
  const [urlError, setUrlError]   = useState('')
  const [step, setStep]           = useState('idle') // idle | importing | done | error
  const [result, setResult]       = useState(null)
  const [errorMsg, setErrorMsg]   = useState('')

  if (!isOpen) return null

  const handleClose = () => {
    if (step === 'importing') return
    setUrl('')
    setUrlError('')
    setStep('idle')
    setResult(null)
    setErrorMsg('')
    onClose()
  }

  const handleImport = async (e) => {
    e.preventDefault()
    setUrlError('')

    // Client-side validation
    const id = extractPlaylistId(url.trim())
    if (!id) {
      setUrlError('Paste a valid YouTube playlist URL (it must contain ?list=…)')
      return
    }

    setStep('importing')
    try {
      const data = await importMutation.mutateAsync({
        url: url.trim(),
        ownerId: user.id,
        visibility,
      })
      setResult(data)
      setStep('done')
      onSuccess?.(data.playlist)
    } catch (err) {
      setErrorMsg(err.message || 'Import failed. Check the URL and your YouTube API key.')
      setStep('error')
    }
  }

  const handleImportAnother = () => {
    setUrl('')
    setUrlError('')
    setStep('idle')
    setResult(null)
    setErrorMsg('')
  }

  return (
    <>
      {/* Backdrop */}
      <div
        onClick={handleClose}
        style={{
          position: 'fixed', inset: 0, zIndex: 100,
          background: 'rgba(0,0,0,0.7)',
          backdropFilter: 'blur(4px)',
          WebkitBackdropFilter: 'blur(4px)',
        }}
      />

      {/* Modal panel */}
      <div
        className="modal-overlay"
        style={{
          position: 'fixed', inset: 0, zIndex: 101,
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          padding: '16px',
          pointerEvents: 'none',
        }}
      >
      <div
        className="modal-panel"
        style={{
          pointerEvents: 'all',
          width: '100%', maxWidth: 480,
          background: 'var(--color-bg-surface)',
          border: '1px solid var(--color-border-strong)',
          borderRadius: 'var(--radius-xl)',
          padding: '28px',
          boxShadow: 'var(--shadow-lg)',
          animation: 'fadeIn 200ms ease',
        }}
      >
        {/* Header */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '24px' }}>
          <div>
            <h2 style={{ fontSize: '1.1rem', fontWeight: 700, color: 'var(--color-text-primary)', marginBottom: '4px' }}>
              Import YouTube playlist
            </h2>
            <p style={{ fontSize: '0.8rem', color: 'var(--color-text-muted)' }}>
              Paste a playlist URL to import all songs
            </p>
          </div>
          {step !== 'importing' && (
            <button onClick={handleClose} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--color-text-muted)', padding: 4, borderRadius: 'var(--radius-sm)', display: 'flex' }}
              onMouseEnter={e => (e.currentTarget.style.color = 'var(--color-text-primary)')}
              onMouseLeave={e => (e.currentTarget.style.color = 'var(--color-text-muted)')}
            >
              <X size={18} />
            </button>
          )}
        </div>

        {/* ── States ── */}

        {/* Idle: form */}
        {step === 'idle' && (
          <form onSubmit={handleImport} style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
            <Input
              label="YouTube playlist URL"
              placeholder="https://youtube.com/playlist?list=PLxxxxxx"
              icon={Link2}
              value={url}
              onChange={e => { setUrl(e.target.value); setUrlError('') }}
              error={urlError}
              autoFocus
            />

            {/* Visibility picker */}
            <div>
              <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 500, color: 'var(--color-text-secondary)', marginBottom: '10px' }}>
                Visibility
              </label>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {VISIBILITY_OPTIONS.map(({ value, label, icon: Icon, desc }) => {
                  const active = visibility === value
                  return (
                    <button
                      key={value}
                      type="button"
                      onClick={() => setVisibility(value)}
                      style={{
                        display: 'flex', alignItems: 'center', gap: '12px',
                        padding: '10px 14px',
                        background: active ? 'var(--color-accent-dim)' : 'var(--color-bg-elevated)',
                        border: `1px solid ${active ? 'rgba(124,58,237,0.4)' : 'var(--color-border)'}`,
                        borderRadius: 'var(--radius-md)',
                        cursor: 'pointer',
                        textAlign: 'left',
                        transition: 'all var(--transition-fast)',
                        width: '100%',
                        fontFamily: 'var(--font-sans)',
                      }}
                    >
                      <Icon size={15} color={active ? 'var(--color-accent-light)' : 'var(--color-text-muted)'} />
                      <div>
                        <p style={{ fontSize: '0.85rem', fontWeight: 500, color: active ? 'var(--color-accent-light)' : 'var(--color-text-primary)', lineHeight: 1 }}>
                          {label}
                        </p>
                        <p style={{ fontSize: '0.73rem', color: 'var(--color-text-muted)', marginTop: 3 }}>
                          {desc}
                        </p>
                      </div>
                      {active && (
                        <CheckCircle2 size={15} color="var(--color-accent-light)" style={{ marginLeft: 'auto', flexShrink: 0 }} />
                      )}
                    </button>
                  )
                })}
              </div>
            </div>

            <Button type="submit" fullWidth disabled={!url.trim()}>
              Import playlist
            </Button>
          </form>
        )}

        {/* Importing: progress */}
        {step === 'importing' && (
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '20px', padding: '16px 0' }}>
            <div style={{ width: 52, height: 52, borderRadius: 'var(--radius-full)', background: 'var(--color-accent-dim)', border: '1px solid rgba(124,58,237,0.3)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <Loader2 size={24} color="var(--color-accent-light)" style={{ animation: 'spin 1s linear infinite' }} />
            </div>
            <div style={{ textAlign: 'center' }}>
              <p style={{ fontSize: '0.95rem', fontWeight: 600, color: 'var(--color-text-primary)', marginBottom: '6px' }}>
                Importing playlist…
              </p>
              <p style={{ fontSize: '0.8rem', color: 'var(--color-text-muted)' }}>
                Fetching songs from YouTube. This may take a moment for large playlists.
              </p>
            </div>
          </div>
        )}

        {/* Done: success */}
        {step === 'done' && result && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '14px', padding: '8px 0' }}>
              <div style={{ width: 52, height: 52, borderRadius: 'var(--radius-full)', background: 'rgba(34,197,94,0.12)', border: '1px solid rgba(34,197,94,0.3)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <CheckCircle2 size={26} color="#4ADE80" />
              </div>
              <div style={{ textAlign: 'center' }}>
                <p style={{ fontSize: '0.95rem', fontWeight: 600, color: 'var(--color-text-primary)', marginBottom: '6px' }}>
                  Playlist imported!
                </p>
                <p style={{ fontSize: '0.85rem', color: 'var(--color-text-secondary)' }}>
                  <strong style={{ color: 'var(--color-text-primary)' }}>{result.playlist.title}</strong>
                  {' '}— {result.songCount} songs added
                </p>
              </div>
            </div>

            <div style={{ display: 'flex', gap: '10px' }}>
              <Button variant="ghost" fullWidth onClick={handleImportAnother}>
                Import another
              </Button>
              <Button fullWidth onClick={handleClose}>
                Done
              </Button>
            </div>
          </div>
        )}

        {/* Error state */}
        {step === 'error' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
            <div style={{ display: 'flex', gap: '12px', padding: '14px', background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.3)', borderRadius: 'var(--radius-md)' }}>
              <AlertCircle size={18} color="var(--color-danger)" style={{ flexShrink: 0, marginTop: 1 }} />
              <div>
                <p style={{ fontSize: '0.85rem', fontWeight: 500, color: '#FCA5A5', marginBottom: '4px' }}>Import failed</p>
                <p style={{ fontSize: '0.78rem', color: '#FCA5A5', opacity: 0.8, lineHeight: 1.5 }}>{errorMsg}</p>
              </div>
            </div>
            <div style={{ display: 'flex', gap: '10px' }}>
              <Button variant="ghost" fullWidth onClick={handleClose}>Cancel</Button>
              <Button fullWidth onClick={handleImportAnother}>Try again</Button>
            </div>
          </div>
        )}
      </div>

      {/* Spin keyframe injected inline */}
      <style>{`@keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }`}</style>
      </div>
    </>
  )
}
