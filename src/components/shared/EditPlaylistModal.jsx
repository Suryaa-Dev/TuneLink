import { useState, useEffect } from 'react'
import { X, Lock, Globe, Users, Check } from 'lucide-react'
import { useUpdatePlaylist } from '@/hooks/usePlaylists.js'
import Button from '@/components/ui/Button.jsx'
import Input from '@/components/ui/Input.jsx'

/**
 * EditPlaylistModal
 * ─────────────────
 * Modal for editing playlist title, description, and visibility.
 *
 * Props:
 *   playlist  {object | null}  — playlist to edit (null = closed)
 *   onClose   {() => void}
 */

const VISIBILITY_OPTIONS = [
  { value: 'private',     label: 'Private',     Icon: Lock,  desc: 'Only you' },
  { value: 'invite_only', label: 'Invite only',  Icon: Users, desc: 'Invited users' },
  { value: 'public',      label: 'Public',       Icon: Globe, desc: 'Everyone' },
]

export default function EditPlaylistModal({ playlist, onClose }) {
  const updateMutation = useUpdatePlaylist()

  const [form, setForm] = useState({ title: '', description: '', visibility: 'private' })
  const [error, setError] = useState('')

  useEffect(() => {
    if (playlist) {
      setForm({
        title:       playlist.title       || '',
        description: playlist.description || '',
        visibility:  playlist.visibility  || 'private',
      })
      setError('')
    }
  }, [playlist])

  if (!playlist) return null

  const handleSave = async (e) => {
    e.preventDefault()
    if (!form.title.trim()) { setError('Title is required'); return }
    setError('')
    try {
      await updateMutation.mutateAsync({
        playlistId: playlist.id,
        updates: {
          title:       form.title.trim(),
          description: form.description.trim(),
          visibility:  form.visibility,
        },
      })
      onClose()
    } catch (err) {
      setError(err.message || 'Could not save changes')
    }
  }

  const saving = updateMutation.isPending

  return (
    <>
      <div onClick={onClose} style={{ position: 'fixed', inset: 0, zIndex: 100, background: 'rgba(0,0,0,0.7)', backdropFilter: 'blur(4px)', WebkitBackdropFilter: 'blur(4px)' }} />

      <div className="modal-overlay" style={{ position: 'fixed', inset: 0, zIndex: 101, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '16px', pointerEvents: 'none' }}>
      <div className="modal-panel" style={{ pointerEvents: 'all', width: '100%', maxWidth: 460, background: 'var(--color-bg-surface)', border: '1px solid var(--color-border-strong)', borderRadius: 'var(--radius-xl)', padding: '28px', boxShadow: 'var(--shadow-lg)', animation: 'fadeIn 200ms ease' }}>
        {/* Header */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' }}>
          <h2 style={{ fontSize: '1.1rem', fontWeight: 700, color: 'var(--color-text-primary)' }}>Edit playlist</h2>
          <button onClick={onClose} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--color-text-muted)', padding: 4, display: 'flex', borderRadius: 'var(--radius-sm)' }}
            onMouseEnter={e => (e.currentTarget.style.color = 'var(--color-text-primary)')}
            onMouseLeave={e => (e.currentTarget.style.color = 'var(--color-text-muted)')}
          >
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSave} style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
          <Input label="Title" value={form.title} onChange={e => setForm(f => ({ ...f, title: e.target.value }))} disabled={saving} />

          <div>
            <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 500, color: 'var(--color-text-secondary)', marginBottom: '6px' }}>Description</label>
            <textarea value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} maxLength={500} rows={3} disabled={saving}
              style={{ width: '100%', padding: '11px 12px', background: 'var(--color-bg-elevated)', border: '1px solid var(--color-border-strong)', borderRadius: 'var(--radius-md)', color: 'var(--color-text-primary)', fontSize: '0.875rem', fontFamily: 'var(--font-sans)', outline: 'none', resize: 'vertical', minHeight: 80, transition: 'border-color var(--transition-fast)' }}
              onFocus={e => (e.target.style.borderColor = 'var(--color-accent)')}
              onBlur={e => (e.target.style.borderColor = 'var(--color-border-strong)')}
            />
          </div>

          {/* Visibility */}
          <div>
            <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 500, color: 'var(--color-text-secondary)', marginBottom: '8px' }}>Visibility</label>
            <div style={{ display: 'flex', gap: '8px' }}>
              {VISIBILITY_OPTIONS.map(({ value, label, Icon }) => {
                const active = form.visibility === value
                return (
                  <button key={value} type="button" onClick={() => setForm(f => ({ ...f, visibility: value }))}
                    style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '6px', padding: '10px 8px', background: active ? 'var(--color-accent-dim)' : 'var(--color-bg-elevated)', border: `1px solid ${active ? 'rgba(124,58,237,0.4)' : 'var(--color-border)'}`, borderRadius: 'var(--radius-md)', cursor: 'pointer', transition: 'all var(--transition-fast)', fontFamily: 'var(--font-sans)' }}>
                    <Icon size={16} color={active ? 'var(--color-accent-light)' : 'var(--color-text-muted)'} />
                    <span style={{ fontSize: '0.75rem', color: active ? 'var(--color-accent-light)' : 'var(--color-text-secondary)', fontWeight: active ? 500 : 400 }}>{label}</span>
                  </button>
                )
              })}
            </div>
          </div>

          {error && <p style={{ fontSize: '0.8rem', color: 'var(--color-danger)' }}>{error}</p>}

          <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end' }}>
            <Button type="button" variant="ghost" size="sm" onClick={onClose} disabled={saving}>Cancel</Button>
            <Button type="submit" size="sm" disabled={saving || !form.title.trim()}>
              {saving ? 'Saving…' : <><Check size={13} /> Save changes</>}
            </Button>
          </div>
        </form>
      </div>
      </div>
    </>
  )
}
