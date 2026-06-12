import { useRef, useCallback, useState } from 'react'
import {
  Play, Pause, SkipBack, SkipForward,
  Volume2, VolumeX, Shuffle, Repeat, Repeat1,
  Music2, Loader2, Tv2, X,
} from 'lucide-react'
import { usePlayer } from '@/context/PlayerContext.jsx'
import { formatDuration } from '@/lib/youtube.js'

/**
 * PlayerBar
 *
 * TWO MODES:
 *
 * Normal mode (videoVisible = false):
 *   Desktop: [thumbnail | title+channel] [shuffle prev play next repeat | seekbar] [volume | TV btn]
 *   Mobile:  [thumbnail | title+channel] [prev play next]
 *
 * Video mode (videoVisible = true):
 *   All devices: [thumbnail | title+channel | X Close]
 *   → No seek bar, no controls, no TV button — all that lives in the VideoPanel.
 *   → Clean minimal strip so there's zero repetition.
 */
export default function PlayerBar() {
  const { state, actions, currentSong } = usePlayer()
  const { status, progress, duration, volume, shuffle, repeat, videoVisible } = state

  const seekbarRef = useRef(null)
  const isDragging = useRef(false)
  const [dragPct, setDragPct] = useState(null)

  const isPlaying = status === 'playing'
  const isLoading = status === 'loading'
  const hasTrack  = !!currentSong

  const progressPct = duration > 0 ? (progress / duration) * 100 : 0
  const displayPct  = dragPct ?? progressPct

  const getPct = useCallback((clientX) => {
    if (!seekbarRef.current || !duration) return 0
    const rect = seekbarRef.current.getBoundingClientRect()
    return Math.max(0, Math.min(100, ((clientX - rect.left) / rect.width) * 100))
  }, [duration])

  const handleSeekDown = (e) => {
    if (!hasTrack || !duration) return
    isDragging.current = true
    setDragPct(getPct(e.clientX))
    e.currentTarget.setPointerCapture(e.pointerId)
  }
  const handleSeekMove = (e) => { if (isDragging.current) setDragPct(getPct(e.clientX)) }
  const handleSeekUp   = (e) => {
    if (!isDragging.current) return
    isDragging.current = false
    actions.seek((getPct(e.clientX) / 100) * duration)
    setDragPct(null)
  }

  const RepeatIcon   = repeat === 'one' ? Repeat1 : Repeat
  const repeatActive = repeat !== 'none'

  // ── VIDEO MODE: minimal strip ─────────────────────────
  if (videoVisible) {
    return (
      <div
        className="player-bar"
        style={{
          height: 'var(--player-height)',
          background: 'var(--color-bg-surface)',
          borderTop: '1px solid var(--color-border)',
          display: 'flex',
          alignItems: 'center',
          padding: '0 16px',
          gap: 12,
          flexShrink: 0,
          position: 'relative',
          zIndex: 50,
        }}
      >
        {/* Thumbnail */}
        <div style={{
          width: 44, height: 44,
          borderRadius: 'var(--radius-md)',
          background: 'var(--color-bg-elevated)',
          border: '1px solid var(--color-accent)',
          flexShrink: 0, overflow: 'hidden',
        }}>
          {currentSong?.thumbnail_url
            ? <img src={currentSong.thumbnail_url} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
            : <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><Music2 size={18} color="var(--color-text-muted)" /></div>
          }
        </div>

        {/* Song info */}
        <div style={{ flex: 1, minWidth: 0 }}>
          <p style={{ fontSize: '0.85rem', fontWeight: 500, color: 'var(--color-text-primary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {currentSong?.title ?? 'Nothing playing'}
          </p>
          <p style={{ fontSize: '0.72rem', color: 'var(--color-text-muted)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {currentSong?.channel_name ?? ''}
          </p>
        </div>

        {/* Close video — single action */}
        <button
          onClick={actions.closeVideo}
          title="Close video"
          style={{
            display: 'flex', alignItems: 'center', gap: 6,
            padding: '6px 12px',
            borderRadius: 'var(--radius-md)',
            background: 'var(--color-bg-elevated)',
            border: '1px solid var(--color-border-strong)',
            color: 'var(--color-text-secondary)',
            fontSize: '0.78rem', fontWeight: 500,
            cursor: 'pointer', flexShrink: 0,
            fontFamily: 'var(--font-sans)',
            transition: 'all var(--transition-fast)',
          }}
          onMouseEnter={e => { e.currentTarget.style.color = 'var(--color-text-primary)'; e.currentTarget.style.borderColor = 'var(--color-border-strong)' }}
          onMouseLeave={e => { e.currentTarget.style.color = 'var(--color-text-secondary)' }}
        >
          <X size={14} />
          <span className="pb-close-label">Close</span>
        </button>

        <style>{`
          @media (max-width: 768px) {
            .player-bar {
              height: var(--mobile-player-height) !important;
              padding: 0 12px !important;
              bottom: calc(var(--mobile-nav-height) + env(safe-area-inset-bottom, 0px));
              position: fixed !important;
              left: 0; right: 0;
              z-index: 90;
            }
          }
        `}</style>
      </div>
    )
  }

  // ── NORMAL MODE: full controls ────────────────────────
  return (
    <div
      className="player-bar"
      style={{
        height: 'var(--player-height)',
        background: 'var(--color-bg-surface)',
        borderTop: '1px solid var(--color-border)',
        display: 'grid',
        gridTemplateColumns: '1fr auto 1fr',
        alignItems: 'center',
        padding: '0 20px',
        gap: '12px',
        flexShrink: 0,
        position: 'relative',
        zIndex: 50,
      }}
    >
      {/* ══ LEFT: thumbnail + song info ══════════════════════ */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '12px', minWidth: 0 }}>
        {/* Thumbnail — click to open video */}
        <button
          onClick={hasTrack ? actions.toggleVideo : undefined}
          title="Watch video"
          style={{
            width: 44, height: 44,
            borderRadius: 'var(--radius-md)',
            background: 'var(--color-bg-elevated)',
            border: '1px solid var(--color-border)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            flexShrink: 0, overflow: 'hidden',
            cursor: hasTrack ? 'pointer' : 'default',
            transition: 'border-color var(--transition-fast), transform var(--transition-fast)',
            padding: 0, position: 'relative',
          }}
          onMouseEnter={e => { if (hasTrack) e.currentTarget.style.transform = 'scale(1.04)' }}
          onMouseLeave={e => { e.currentTarget.style.transform = 'scale(1)' }}
        >
          {currentSong?.thumbnail_url
            ? <img src={currentSong.thumbnail_url} alt={currentSong.title} style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
            : <Music2 size={18} color="var(--color-text-muted)" />
          }
          {hasTrack && (
            <div className="thumb-overlay" style={{ position: 'absolute', inset: 0, background: 'rgba(0,0,0,0.55)', display: 'flex', alignItems: 'center', justifyContent: 'center', opacity: 0, transition: 'opacity var(--transition-fast)' }}>
              <Tv2 size={16} color="white" />
            </div>
          )}
        </button>

        <div style={{ minWidth: 0, flex: 1 }}>
          <p style={{ fontSize: '0.85rem', fontWeight: 500, color: hasTrack ? 'var(--color-text-primary)' : 'var(--color-text-muted)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {currentSong?.title ?? 'Nothing playing'}
          </p>
          <p style={{ fontSize: '0.73rem', color: 'var(--color-text-muted)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {currentSong?.channel_name ?? 'Select a song to play'}
          </p>
        </div>
      </div>

      {/* ══ CENTER: controls + seekbar (desktop only) ════════ */}
      <div className="player-center-controls" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '6px', width: 'clamp(240px, 35vw, 360px)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
          <CtrlBtn onClick={actions.toggleShuffle} active={shuffle} title="Shuffle" className="hide-mobile">
            <Shuffle size={15} />
          </CtrlBtn>
          <CtrlBtn onClick={actions.prev} disabled={!hasTrack} title="Previous">
            <SkipBack size={18} />
          </CtrlBtn>
          <button
            onClick={actions.togglePlay}
            disabled={!hasTrack || isLoading}
            style={{ width: 36, height: 36, borderRadius: '50%', background: hasTrack ? 'var(--color-text-primary)' : 'var(--color-bg-elevated)', border: 'none', cursor: hasTrack ? 'pointer' : 'default', display: 'flex', alignItems: 'center', justifyContent: 'center', transition: 'transform 150ms ease', color: 'var(--color-bg-base)', opacity: !hasTrack ? 0.35 : 1, flexShrink: 0 }}
            onMouseEnter={e => { if (hasTrack) e.currentTarget.style.transform = 'scale(1.08)' }}
            onMouseLeave={e => { e.currentTarget.style.transform = 'scale(1)' }}
          >
            {isLoading ? <Loader2 size={16} style={{ animation: 'spin 0.8s linear infinite' }} /> : isPlaying ? <Pause size={16} fill="currentColor" /> : <Play size={16} fill="currentColor" style={{ marginLeft: 1 }} />}
          </button>
          <CtrlBtn onClick={actions.next} disabled={!hasTrack} title="Next">
            <SkipForward size={18} />
          </CtrlBtn>
          <CtrlBtn onClick={actions.toggleRepeat} active={repeatActive} title={`Repeat: ${repeat}`} className="hide-mobile">
            <RepeatIcon size={15} />
          </CtrlBtn>
        </div>

        {/* Seekbar */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', width: '100%' }}>
          <span style={{ fontSize: '0.68rem', color: 'var(--color-text-muted)', width: 34, textAlign: 'right', flexShrink: 0, fontVariantNumeric: 'tabular-nums' }}>
            {formatDuration(progress)}
          </span>
          <div ref={seekbarRef} onPointerDown={handleSeekDown} onPointerMove={handleSeekMove} onPointerUp={handleSeekUp} style={{ flex: 1, height: 4, background: 'var(--color-bg-border)', borderRadius: 'var(--radius-full)', cursor: hasTrack ? 'pointer' : 'default', position: 'relative', touchAction: 'none' }}>
            <div style={{ width: `${displayPct}%`, height: '100%', background: hasTrack ? 'var(--color-accent-light)' : 'var(--color-bg-border)', borderRadius: 'var(--radius-full)', transition: dragPct !== null ? 'none' : 'width 0.45s linear', position: 'relative' }}>
              {hasTrack && <div style={{ position: 'absolute', right: -4, top: '50%', transform: 'translateY(-50%)', width: 10, height: 10, borderRadius: '50%', background: 'white', opacity: dragPct !== null ? 1 : 0, transition: 'opacity var(--transition-fast)', boxShadow: '0 0 0 2px rgba(167,139,250,0.4)' }} />}
            </div>
          </div>
          <span style={{ fontSize: '0.68rem', color: 'var(--color-text-muted)', width: 34, flexShrink: 0, fontVariantNumeric: 'tabular-nums' }}>
            {formatDuration(duration || currentSong?.duration_seconds || 0)}
          </span>
        </div>
      </div>

      {/* ══ RIGHT: volume + TV button ════════════════════════ */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: '10px' }}>
        {/* Volume */}
        <div className="volume-group" style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
          <button onClick={() => actions.setVolume(volume > 0 ? 0 : 70)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--color-text-muted)', display: 'flex', padding: 2 }}
            onMouseEnter={e => (e.currentTarget.style.color = 'var(--color-text-primary)')}
            onMouseLeave={e => (e.currentTarget.style.color = 'var(--color-text-muted)')}
          >
            {volume === 0 ? <VolumeX size={16} /> : <Volume2 size={16} />}
          </button>
          <input type="range" min={0} max={100} value={volume} onChange={e => actions.setVolume(Number(e.target.value))} style={{ width: 76, accentColor: 'var(--color-accent)', cursor: 'pointer' }} />
        </div>

        {/* Mobile compact prev/play/next */}
        <div className="player-mobile-controls" style={{ display: 'none', alignItems: 'center', gap: 4 }}>
          <button onClick={actions.prev} disabled={!hasTrack} style={{ background: 'none', border: 'none', cursor: hasTrack ? 'pointer' : 'default', color: 'var(--color-text-secondary)', display: 'flex', padding: 4, opacity: hasTrack ? 1 : 0.3 }}><SkipBack size={18} /></button>
          <button onClick={actions.togglePlay} disabled={!hasTrack || isLoading} style={{ width: 34, height: 34, borderRadius: '50%', background: hasTrack ? 'var(--color-text-primary)' : 'var(--color-bg-elevated)', border: 'none', cursor: hasTrack ? 'pointer' : 'default', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--color-bg-base)', opacity: !hasTrack ? 0.35 : 1, flexShrink: 0 }}>
            {isLoading ? <Loader2 size={15} style={{ animation: 'spin 0.8s linear infinite' }} /> : isPlaying ? <Pause size={15} fill="currentColor" /> : <Play size={15} fill="currentColor" style={{ marginLeft: 1 }} />}
          </button>
          <button onClick={actions.next} disabled={!hasTrack} style={{ background: 'none', border: 'none', cursor: hasTrack ? 'pointer' : 'default', color: 'var(--color-text-secondary)', display: 'flex', padding: 4, opacity: hasTrack ? 1 : 0.3 }}><SkipForward size={18} /></button>
        </div>

        {/* TV / Watch video button */}
        <button
          onClick={hasTrack ? actions.toggleVideo : undefined}
          title="Watch video"
          style={{ width: 32, height: 32, borderRadius: 'var(--radius-md)', background: 'transparent', border: '1px solid transparent', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: hasTrack ? 'pointer' : 'not-allowed', color: 'var(--color-text-muted)', transition: 'all var(--transition-fast)', opacity: hasTrack ? 1 : 0.35 }}
          onMouseEnter={e => { if (!hasTrack) return; e.currentTarget.style.background = 'var(--color-accent-dim)'; e.currentTarget.style.color = 'var(--color-accent-light)'; e.currentTarget.style.borderColor = 'rgba(124,58,237,0.4)' }}
          onMouseLeave={e => { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.color = 'var(--color-text-muted)'; e.currentTarget.style.borderColor = 'transparent' }}
        >
          <Tv2 size={16} />
        </button>
      </div>

      <style>{`
        @keyframes spin { from{transform:rotate(0deg)} to{transform:rotate(360deg)} }
        button:hover .thumb-overlay { opacity: 1 !important; }

        .player-mobile-controls { display: none !important; }

        @media (max-width: 768px) {
          .player-bar {
            height: var(--mobile-player-height) !important;
            padding: 0 12px !important;
            grid-template-columns: 1fr auto !important;
            bottom: calc(var(--mobile-nav-height) + env(safe-area-inset-bottom, 0px));
            position: fixed !important;
            left: 0; right: 0;
            z-index: 90;
          }
          .player-center-controls { display: none !important; }
          .volume-group { display: none !important; }
          .player-mobile-controls { display: flex !important; }
        }
      `}</style>
    </div>
  )
}

function CtrlBtn({ children, onClick, active = false, disabled = false, title, className = '' }) {
  return (
    <button onClick={onClick} disabled={disabled} title={title} className={className}
      style={{ background: 'transparent', border: 'none', color: active ? 'var(--color-accent-light)' : disabled ? 'var(--color-text-muted)' : 'var(--color-text-secondary)', cursor: disabled ? 'default' : 'pointer', padding: 4, borderRadius: 'var(--radius-sm)', display: 'flex', alignItems: 'center', justifyContent: 'center', transition: 'color var(--transition-fast)', opacity: disabled ? 0.3 : 1, position: 'relative', flexShrink: 0 }}
      onMouseEnter={e => !disabled && !active && (e.currentTarget.style.color = 'var(--color-text-primary)')}
      onMouseLeave={e => !disabled && (e.currentTarget.style.color = active ? 'var(--color-accent-light)' : 'var(--color-text-secondary)')}
    >
      {children}
      {active && <span style={{ position: 'absolute', bottom: 0, left: '50%', transform: 'translateX(-50%)', width: 3, height: 3, borderRadius: '50%', background: 'var(--color-accent-light)' }} />}
    </button>
  )
}