import { useNavigate } from 'react-router-dom'
import { Music2, Lock, Globe, Users, MoreHorizontal, Trash2, Edit2, RefreshCw } from 'lucide-react'
import { useState, useRef, useEffect } from 'react'
import Badge from '@/components/ui/Badge.jsx'

/**
 * PlaylistCard
 * ────────────
 * Displays a single playlist in a card grid.
 * Shows cover art, title, song count, visibility badge.
 * Owner sees a "⋯" context menu with edit / sync / delete actions.
 *
 * Props:
 *   playlist   {object}  — playlist row from Supabase
 *   isOwner    {boolean} — show edit/delete actions
 *   onDelete   {fn}
 *   onSync     {fn}
 *   onEdit     {fn}
 */

const VIS_CONFIG = {
  private:     { label: 'Private',     variant: 'danger',  Icon: Lock },
  invite_only: { label: 'Invite only', variant: 'warning', Icon: Users },
  public:      { label: 'Public',      variant: 'success', Icon: Globe },
}

export default function PlaylistCard({ playlist, isOwner = false, onDelete, onSync, onEdit }) {
  const navigate   = useNavigate()
  const [menuOpen, setMenuOpen] = useState(false)
  const menuRef    = useRef(null)
  const vis        = VIS_CONFIG[playlist.visibility] || VIS_CONFIG.private
  const VisIcon    = vis.Icon

  // Close menu when clicking outside
  useEffect(() => {
    if (!menuOpen) return
    const handler = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) setMenuOpen(false)
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [menuOpen])

  return (
    <div
      style={{
        background: 'var(--color-bg-surface)',
        border: '1px solid var(--color-border)',
        borderRadius: 'var(--radius-lg)',
        overflow: 'hidden',
        transition: 'border-color var(--transition-fast), transform var(--transition-fast)',
        cursor: 'pointer',
        position: 'relative',
      }}
      onMouseEnter={e => {
        e.currentTarget.style.borderColor = 'var(--color-border-strong)'
        e.currentTarget.style.transform = 'translateY(-2px)'
      }}
      onMouseLeave={e => {
        e.currentTarget.style.borderColor = 'var(--color-border)'
        e.currentTarget.style.transform = 'translateY(0)'
      }}
      onClick={() => navigate(`/playlist/${playlist.id}`)}
    >
      {/* Cover art */}
      <div style={{ width: '100%', aspectRatio: '1', background: 'var(--color-bg-elevated)', overflow: 'hidden', position: 'relative' }}>
        {playlist.thumbnail_url ? (
          <img
            src={playlist.thumbnail_url}
            alt={playlist.title}
            style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
            loading="lazy"
          />
        ) : (
          <div style={{ width: '100%', height: '100%', background: 'linear-gradient(135deg, var(--color-accent-dim) 0%, var(--color-bg-elevated) 100%)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <Music2 size={40} color="var(--color-text-muted)" />
          </div>
        )}

        {/* Visibility badge overlay */}
        <div style={{ position: 'absolute', top: 8, left: 8 }}>
          <Badge variant={vis.variant}>
            <VisIcon size={10} /> {vis.label}
          </Badge>
        </div>

        {/* Owner context menu button */}
        {isOwner && (
          <div
            ref={menuRef}
            style={{ position: 'absolute', top: 8, right: 8 }}
            onClick={e => e.stopPropagation()}
          >
            <button
              onClick={() => setMenuOpen(o => !o)}
              style={{
                width: 28, height: 28,
                borderRadius: 'var(--radius-sm)',
                background: 'rgba(0,0,0,0.6)',
                border: '1px solid rgba(255,255,255,0.1)',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                cursor: 'pointer', color: 'white',
                transition: 'background var(--transition-fast)',
              }}
              onMouseEnter={e => (e.currentTarget.style.background = 'rgba(0,0,0,0.85)')}
              onMouseLeave={e => (e.currentTarget.style.background = 'rgba(0,0,0,0.6)')}
            >
              <MoreHorizontal size={14} />
            </button>

            {/* Dropdown menu */}
            {menuOpen && (
              <div style={{
                position: 'absolute', top: '100%', right: 0, marginTop: 4,
                background: 'var(--color-bg-elevated)',
                border: '1px solid var(--color-border-strong)',
                borderRadius: 'var(--radius-md)',
                boxShadow: 'var(--shadow-md)',
                minWidth: 160, zIndex: 10,
                overflow: 'hidden',
                animation: 'fadeIn 150ms ease',
              }}>
                <MenuButton icon={Edit2} label="Edit details" onClick={() => { setMenuOpen(false); onEdit?.() }} />
                <MenuButton icon={RefreshCw} label="Sync with YouTube" onClick={() => { setMenuOpen(false); onSync?.() }} />
                <div style={{ height: 1, background: 'var(--color-border)', margin: '4px 0' }} />
                <MenuButton icon={Trash2} label="Delete playlist" danger onClick={() => { setMenuOpen(false); onDelete?.() }} />
              </div>
            )}
          </div>
        )}
      </div>

      {/* Card body */}
      <div style={{ padding: '14px' }}>
        <p style={{ fontSize: '0.9rem', fontWeight: 600, color: 'var(--color-text-primary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', marginBottom: '4px' }}>
          {playlist.title}
        </p>
        <p style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)' }}>
          {playlist.song_count ?? 0} songs
          {playlist.synced_at && ` · Synced ${timeAgo(playlist.synced_at)}`}
        </p>
      </div>
    </div>
  )
}

function MenuButton({ icon: Icon, label, onClick, danger = false }) {
  return (
    <button
      onClick={onClick}
      style={{
        display: 'flex', alignItems: 'center', gap: '10px',
        width: '100%', padding: '9px 14px',
        background: 'transparent', border: 'none',
        color: danger ? 'var(--color-danger)' : 'var(--color-text-secondary)',
        fontSize: '0.82rem', cursor: 'pointer',
        textAlign: 'left', fontFamily: 'var(--font-sans)',
        transition: 'background var(--transition-fast), color var(--transition-fast)',
      }}
      onMouseEnter={e => {
        e.currentTarget.style.background = danger ? 'rgba(239,68,68,0.1)' : 'var(--color-bg-hover)'
        if (!danger) e.currentTarget.style.color = 'var(--color-text-primary)'
      }}
      onMouseLeave={e => {
        e.currentTarget.style.background = 'transparent'
        e.currentTarget.style.color = danger ? 'var(--color-danger)' : 'var(--color-text-secondary)'
      }}
    >
      <Icon size={14} /> {label}
    </button>
  )
}

/** Simple relative time string */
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
