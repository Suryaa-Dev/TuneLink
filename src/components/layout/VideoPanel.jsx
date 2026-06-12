import { useRef, useEffect, useState, useCallback, forwardRef } from 'react'
import {
  X, SkipBack, SkipForward, Play, Pause, Loader2,
  MessageSquare, Music2, Clock, Send, Reply,
  Trash2, Edit2, Check, CornerDownRight, User, ChevronDown,
} from 'lucide-react'
import { usePlayer } from '@/context/PlayerContext.jsx'
import { useAuth } from '@/context/AuthContext.jsx'
import { formatDuration } from '@/lib/youtube.js'
import {
  useComments, useCommentUsers, usePostComment,
  useDeleteComment, useEditComment,
} from '@/hooks/useComments.js'

/**
 * VideoPanel
 *
 * Layout (YouTube-style):
 *  ┌─────────────────────────────────────────────┐
 *  │  ← Song title           channel      [X]   │  header
 *  ├──────────────────────┬──────────────────────┤
 *  │                      │                      │
 *  │   16:9 video (60%)   │   comments (40%)     │
 *  │                      │   scrollable         │
 *  ├──────────────────────┤                      │
 *  │  ⏮  ▶  ⏭  ───────  │                      │
 *  └──────────────────────┴──────────────────────┘
 *
 * Mobile: single column — header → video → controls → comments
 *
 * CRITICAL: The YT iframe (#yt-player-wrap) is repositioned via
 * getBoundingClientRect. The video box itself has pointer-events:none
 * so the iframe (on top) handles all input. NO overlay goes on top
 * of the iframe — that caused the black screen.
 */
export default function VideoPanel() {
  const { state, actions, currentSong } = usePlayer()
  const { videoVisible, status, queue, currentIndex, progress, duration, playlistMeta } = state

  const videoBoxRef = useRef(null)
  const progressRef = useRef(null)
  const isDragging  = useRef(false)
  const syncRafRef  = useRef(null)
  const [dragPct, setDragPct] = useState(null)

  // ── Sync iframe into videoBoxRef ──────────────────────────
  const syncIframe = useCallback(() => {
    const ytWrap = document.getElementById('yt-player-wrap')
    if (!ytWrap) return
    if (!videoBoxRef.current) { hideIframeImpl(ytWrap); return }
    const rect = videoBoxRef.current.getBoundingClientRect()
    if (rect.width === 0 || rect.height === 0) {
      // Not measured yet — retry next frame
      syncRafRef.current = requestAnimationFrame(syncIframe)
      return
    }
    ytWrap.style.position   = 'fixed'
    ytWrap.style.left       = `${rect.left}px`
    ytWrap.style.top        = `${rect.top}px`
    ytWrap.style.width      = `${rect.width}px`
    ytWrap.style.height     = `${rect.height}px`
    ytWrap.style.zIndex     = '56'
    ytWrap.style.opacity    = '1'
    ytWrap.style.overflow   = 'hidden'
    ytWrap.style.pointerEvents = 'auto'
    ytWrap.style.bottom     = 'auto'
    ytWrap.style.right      = 'auto'
  }, [])

  function hideIframeImpl(el) {
    el.style.position    = 'fixed'
    el.style.width       = '1px'
    el.style.height      = '1px'
    el.style.bottom      = '-10px'
    el.style.right       = '-10px'
    el.style.top         = 'auto'
    el.style.left        = 'auto'
    el.style.zIndex      = '-1'
    el.style.opacity     = '0'
    el.style.pointerEvents = 'none'
    el.style.overflow    = 'hidden'
  }

  const hideIframe = useCallback(() => {
    const ytWrap = document.getElementById('yt-player-wrap')
    if (ytWrap) hideIframeImpl(ytWrap)
  }, [])

  // Show/hide on videoVisible change
  useEffect(() => {
    cancelAnimationFrame(syncRafRef.current)
    if (videoVisible) {
      // RAF chain to let panel render and measure correctly
      syncRafRef.current = requestAnimationFrame(() => {
        syncRafRef.current = requestAnimationFrame(syncIframe)
      })
      // Belt-and-suspenders re-syncs after CSS settles
      const t1 = setTimeout(syncIframe, 100)
      const t2 = setTimeout(syncIframe, 300)
      return () => { clearTimeout(t1); clearTimeout(t2) }
    } else {
      hideIframe()
    }
  }, [videoVisible, syncIframe, hideIframe])

  // Re-sync on window resize
  useEffect(() => {
    if (!videoVisible) return
    const onResize = () => {
      cancelAnimationFrame(syncRafRef.current)
      syncRafRef.current = requestAnimationFrame(syncIframe)
    }
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [videoVisible, syncIframe])

  // ESC to close
  useEffect(() => {
    if (!videoVisible) return
    const fn = (e) => { if (e.key === 'Escape') actions.closeVideo() }
    window.addEventListener('keydown', fn)
    return () => window.removeEventListener('keydown', fn)
  }, [videoVisible, actions])

  // ── Seek bar ──────────────────────────────────────────────
  const getPct = useCallback((clientX) => {
    if (!progressRef.current || !duration) return 0
    const rect = progressRef.current.getBoundingClientRect()
    return Math.max(0, Math.min(100, ((clientX - rect.left) / rect.width) * 100))
  }, [duration])

  const onSeekDown = (e) => {
    if (!duration) return
    isDragging.current = true
    setDragPct(getPct(e.clientX))
    e.currentTarget.setPointerCapture(e.pointerId)
  }
  const onSeekMove = (e) => { if (isDragging.current) setDragPct(getPct(e.clientX)) }
  const onSeekUp   = (e) => {
    if (!isDragging.current) return
    isDragging.current = false
    actions.seek((getPct(e.clientX) / 100) * duration)
    setDragPct(null)
  }

  const isPlaying  = status === 'playing'
  const isLoading  = status === 'loading'
  const hasTrack   = !!currentSong
  const displayPct = dragPct ?? (duration > 0 ? (progress / duration) * 100 : 0)
  const hasPrev    = currentIndex > 0
  const hasNext    = currentIndex < queue.length - 1

  if (!videoVisible) return null

  return (
    <>
      {/*
        vp-panel: fixed, fills space between sidebar (left), 0 (top),
        viewport edge (right), and player-bar (bottom).
        z-index 55 = above content, below player-bar(90) & mobile-nav(100).
      */}
      <div className="vp-panel">

        {/* ── HEADER: title + close ──────────────────────── */}
        <div className="vp-header">
          <div style={{ flex: 1, minWidth: 0 }}>
            <p className="vp-title">
              {currentSong?.title ?? 'Nothing playing'}
            </p>
            {currentSong?.channel_name && (
              <p className="vp-channel">{currentSong.channel_name}</p>
            )}
          </div>
          {/* Close only shown on desktop — mobile uses PlayerBar close btn */}
          <button className="vp-close vp-btn vp-close-desktop" onClick={actions.closeVideo} title="Close (Esc)">
            <X size={18} />
          </button>
        </div>

        {/* ── BODY: left (video+controls) + right (comments) */}
        <div className="vp-body">

          {/* LEFT */}
          <div className="vp-left">

            {/*
              Video box — pointer-events:none lets the iframe above
              handle all interactions. NOTHING is placed on top of iframe.
            */}
            <div
              ref={videoBoxRef}
              className="vp-video-box"
              style={{ pointerEvents: 'none' }}
            >
              {/* Loading state — only shown before iframe is ready */}
              {(!hasTrack || isLoading) && (
                <div className="vp-video-placeholder">
                  {isLoading
                    ? <Loader2 size={28} color="rgba(255,255,255,0.35)" style={{ animation: 'vp-spin 0.9s linear infinite' }} />
                    : <Music2  size={32} color="rgba(255,255,255,0.15)" />
                  }
                </div>
              )}
            </div>

            {/* ── Controls bar — BELOW video, never over iframe ── */}
            <div className="vp-controls">
              {/* Seek row */}
              <div className="vp-seek-row">
                <span className="vp-time">{formatDuration(progress)}</span>

                <div
                  ref={progressRef}
                  className="vp-seekbar"
                  onPointerDown={onSeekDown}
                  onPointerMove={onSeekMove}
                  onPointerUp={onSeekUp}
                >
                  <div className="vp-seekbar-fill" style={{ width: `${displayPct}%`, transition: dragPct !== null ? 'none' : 'width 0.4s linear' }}>
                    <div className="vp-seekbar-thumb" style={{ opacity: dragPct !== null ? 1 : 0 }} />
                  </div>
                </div>

                <span className="vp-time" style={{ textAlign: 'left' }}>
                  {formatDuration(duration || currentSong?.duration_seconds || 0)}
                </span>
              </div>

              {/* Button row */}
              <div className="vp-btn-row">
                <button
                  className="vp-btn vp-ctrl-btn"
                  onClick={actions.prev}
                  disabled={!hasPrev}
                  style={{ opacity: hasPrev ? 1 : 0.3 }}
                  title="Previous"
                >
                  <SkipBack size={20} />
                </button>

                <button
                  className="vp-play-btn"
                  onClick={actions.togglePlay}
                  disabled={!hasTrack || isLoading}
                  title={isPlaying ? 'Pause' : 'Play'}
                >
                  {isLoading
                    ? <Loader2 size={18} style={{ animation: 'vp-spin 0.8s linear infinite' }} />
                    : isPlaying
                      ? <Pause size={18} fill="currentColor" />
                      : <Play  size={18} fill="currentColor" style={{ marginLeft: 2 }} />
                  }
                </button>

                <button
                  className="vp-btn vp-ctrl-btn"
                  onClick={actions.next}
                  disabled={!hasNext}
                  style={{ opacity: hasNext ? 1 : 0.3 }}
                  title="Next"
                >
                  <SkipForward size={20} />
                </button>
              </div>
            </div>
          </div>

          {/* RIGHT — comments */}
          <div className="vp-right">
            {currentSong
              ? <InlineComments song={currentSong} playlistMeta={playlistMeta} />
              : <div className="vp-empty"><Music2 size={24} style={{ opacity: 0.2 }} /><span>No song playing</span></div>
            }
          </div>
        </div>
      </div>

      <style>{`
        @keyframes vp-spin { from{transform:rotate(0deg)} to{transform:rotate(360deg)} }

        /* ═══════════════════════════════════════
           PANEL
        ═══════════════════════════════════════ */
        .vp-panel {
          position: fixed;
          top: 0;
          left: var(--sidebar-width);
          right: 0;
          bottom: var(--player-height);
          z-index: 55;
          background: var(--color-bg-base);
          display: flex;
          flex-direction: column;
          overflow: hidden;
        }

        /* ═══════════════════════════════════════
           HEADER
        ═══════════════════════════════════════ */
        .vp-header {
          display: flex;
          align-items: center;
          gap: 12px;
          padding: 10px 16px;
          background: var(--color-bg-surface);
          border-bottom: 1px solid var(--color-border);
          flex-shrink: 0;
          min-height: 52px;
        }
        .vp-title {
          font-size: 0.9rem;
          font-weight: 600;
          color: var(--color-text-primary);
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
        }
        .vp-channel {
          font-size: 0.72rem;
          color: var(--color-text-muted);
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
          margin-top: 1px;
        }
        .vp-close {
          width: 32px; height: 32px;
          background: transparent;
          border: 1px solid transparent;
          border-radius: var(--radius-md);
          display: flex; align-items: center; justify-content: center;
          cursor: pointer;
          color: var(--color-text-secondary);
          flex-shrink: 0;
        }

        /* ═══════════════════════════════════════
           BODY
        ═══════════════════════════════════════ */
        .vp-body {
          flex: 1;
          display: flex;
          flex-direction: row;
          overflow: hidden;
          min-height: 0;
        }
        .vp-left {
          flex: 0 0 60%;
          max-width: 60%;
          min-width: 0;
          display: flex;
          flex-direction: column;
          background: #000;
          overflow: hidden;
        }
        .vp-right {
          flex: 1;
          min-width: 0;
          display: flex;
          flex-direction: column;
          overflow: hidden;
          background: var(--color-bg-base);
          border-left: 1px solid var(--color-border);
        }

        /* ═══════════════════════════════════════
           VIDEO BOX — 16:9, pointer-events:none
        ═══════════════════════════════════════ */
        .vp-video-box {
          width: 100%;
          aspect-ratio: 16 / 9;
          background: #000;
          position: relative;
          flex-shrink: 0;
        }
        .vp-video-placeholder {
          position: absolute;
          inset: 0;
          display: flex;
          align-items: center;
          justify-content: center;
          background: #111;
          /* z-index MUST be above iframe (56) only when shown */
          z-index: 57;
          pointer-events: none;
        }

        /* ═══════════════════════════════════════
           CONTROLS BAR (below video)
        ═══════════════════════════════════════ */
        .vp-controls {
          background: var(--color-bg-surface);
          border-top: 1px solid var(--color-border);
          padding: 8px 16px 12px;
          flex-shrink: 0;
        }
        .vp-seek-row {
          display: flex;
          align-items: center;
          gap: 8px;
          margin-bottom: 8px;
        }
        .vp-time {
          font-size: 0.67rem;
          color: var(--color-text-muted);
          width: 34px;
          flex-shrink: 0;
          font-variant-numeric: tabular-nums;
          text-align: right;
        }
        .vp-seekbar {
          flex: 1;
          height: 4px;
          background: var(--color-bg-border);
          border-radius: var(--radius-full);
          cursor: pointer;
          position: relative;
          touch-action: none;
        }
        .vp-seekbar:hover { height: 6px; }
        .vp-seekbar-fill {
          height: 100%;
          background: var(--color-accent-light);
          border-radius: var(--radius-full);
          position: relative;
        }
        .vp-seekbar-thumb {
          position: absolute;
          right: -5px; top: 50%;
          transform: translateY(-50%);
          width: 12px; height: 12px;
          border-radius: 50%;
          background: white;
          transition: opacity var(--transition-fast);
          box-shadow: 0 0 0 2px rgba(167,139,250,0.5);
        }
        .vp-seekbar:hover .vp-seekbar-thumb { opacity: 1 !important; }

        .vp-btn-row {
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 20px;
        }
        .vp-ctrl-btn {
          width: 36px; height: 36px;
          background: transparent;
          border: 1px solid transparent;
          border-radius: var(--radius-md);
          display: flex; align-items: center; justify-content: center;
          cursor: pointer;
          color: var(--color-text-secondary);
        }
        .vp-play-btn {
          width: 42px; height: 42px;
          border-radius: 50%;
          background: var(--color-text-primary);
          border: none;
          cursor: pointer;
          display: flex; align-items: center; justify-content: center;
          color: var(--color-bg-base);
          flex-shrink: 0;
          transition: transform 150ms ease;
        }
        .vp-play-btn:disabled { opacity: 0.35; cursor: default; }
        .vp-play-btn:not(:disabled):hover { transform: scale(1.07); }
        .vp-btn:hover:not(:disabled) {
          color: var(--color-text-primary) !important;
          background: var(--color-bg-hover) !important;
        }
        .vp-btn:disabled { cursor: default; }

        /* ═══════════════════════════════════════
           EMPTY STATE
        ═══════════════════════════════════════ */
        .vp-empty {
          flex: 1;
          display: flex; flex-direction: column;
          align-items: center; justify-content: center;
          gap: 8px;
          color: var(--color-text-muted);
          font-size: 0.82rem;
        }

        /* ═══════════════════════════════════════
           TABLET
        ═══════════════════════════════════════ */
        @media (min-width: 769px) and (max-width: 1024px) {
          .vp-left { flex: 0 0 55%; max-width: 55%; }
        }

        /* ═══════════════════════════════════════
           MOBILE — single column
        ═══════════════════════════════════════ */
        @media (max-width: 768px) {
          .vp-panel {
            left: 0 !important;
            /* Sit above the fixed player-bar(z:90) + mobile-nav(z:100) */
            bottom: calc(var(--mobile-player-height) + var(--mobile-nav-height) + env(safe-area-inset-bottom, 0px)) !important;
            z-index: 55;
          }
          /* Header hidden on mobile — song info lives in PlayerBar's video mode */
          .vp-header { display: none !important; }
          .vp-body {
            flex-direction: column !important;
            overflow-y: auto !important;
            overflow-x: hidden !important;
            -webkit-overflow-scrolling: touch;
          }
          .vp-left {
            flex: 0 0 auto !important;
            max-width: 100% !important;
            width: 100% !important;
          }
          .vp-video-box {
            /* On mobile ensure the video box doesn't overflow weirdly */
            max-height: 56vw;
          }
          .vp-right {
            flex: 1 1 auto !important;
            min-height: 250px;
            border-left: none !important;
            border-top: 1px solid var(--color-border);
            /* Let parent vp-body handle scroll on mobile */
            overflow: visible !important;
          }
          /* Comments inner list: don't create a nested scroll on mobile */
          .vp-comment-list {
            overflow-y: visible !important;
            max-height: none !important;
          }
        }

        /* ═══════════════════════════════════════
           LANDSCAPE PHONE
        ═══════════════════════════════════════ */
        @media (max-width: 768px) and (orientation: landscape) {
          .vp-body {
            flex-direction: row !important;
            overflow-y: hidden !important;
          }
          .vp-left {
            flex: 0 0 50% !important;
            max-width: 50% !important;
          }
          .vp-video-box { max-height: none; }
          .vp-right {
            border-left: 1px solid var(--color-border) !important;
            border-top: none !important;
            overflow: hidden !important;
          }
          .vp-comment-list {
            overflow-y: auto !important;
          }
        }
      `}</style>
    </>
  )
}

/* ─────────────────────────────────────────────────────────────
   INLINE COMMENTS
───────────────────────────────────────────────────────────── */
function InlineComments({ song, playlistMeta }) {
  const { user } = useAuth()
  const { state: playerState, actions: playerActions, currentSong } = usePlayer()

  const playlistId = playlistMeta?.playlistId ?? null
  const ownerId    = playlistMeta?.ownerId    ?? null
  const isOwner    = !!ownerId && ownerId === user?.id

  const [threadUserId, setThreadUserId] = useState(null)
  const { data: commentUsers = [] }     = useCommentUsers(isOwner ? playlistId : null)
  const { topLevel, replyMap, isLoading } = useComments(song?.id, playlistId, isOwner ? threadUserId : null)

  const postMutation   = usePostComment()
  const deleteMutation = useDeleteComment()
  const editMutation   = useEditComment()

  const [replyingTo, setReplyingTo] = useState(null)
  const [editingId,  setEditingId]  = useState(null)
  const [editBody,   setEditBody]   = useState('')
  const textareaRef = useRef(null)
  const bottomRef   = useRef(null)

  useEffect(() => { setThreadUserId(null); setReplyingTo(null); setEditingId(null) }, [song?.id])
  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: 'smooth' }) }, [topLevel.length])

  const handlePost = async (body, tsec) => {
    if (!body.trim() || !user || !playlistId) return
    await postMutation.mutateAsync({ songId: song.id, playlistId, authorId: user.id, body, parentId: replyingTo?.id ?? null, timestampSec: tsec ?? null })
    setReplyingTo(null)
  }
  const handleDelete = async (c) => {
    if (!window.confirm('Delete this comment?')) return
    await deleteMutation.mutateAsync({ commentId: c.id, songId: song.id })
  }
  const handleEdit = async (c, newBody) => {
    await editMutation.mutateAsync({ commentId: c.id, songId: song.id, body: newBody })
    setEditingId(null)
  }
  const handleTsClick = (sec) => { if (currentSong?.id === song.id) playerActions.seek(sec) }

  const otherCommenters = commentUsers.filter(u => u.id !== ownerId)
  const threadUser      = commentUsers.find(u => u.id === threadUserId)

  return (
    <div style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden', minHeight: 0 }}>
      {/* Comments header */}
      <div style={{ padding: '10px 14px', borderBottom: '1px solid var(--color-border)', flexShrink: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
        <MessageSquare size={13} color="var(--color-accent-light)" />
        <span style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--color-text-secondary)', textTransform: 'uppercase', letterSpacing: '0.06em' }}>Comments</span>
        {topLevel.length > 0 && <span style={{ fontSize: '0.7rem', color: 'var(--color-text-muted)' }}>{topLevel.length}</span>}
        {isOwner && otherCommenters.length > 0 && (
          <div style={{ marginLeft: 'auto' }}>
            <MiniUserPicker users={otherCommenters} selected={threadUser} onSelect={u => setThreadUserId(u?.id ?? null)} />
          </div>
        )}
      </div>

      {/* Thread list */}
      <div className="vp-comment-list" style={{ flex: 1, overflowY: 'auto', padding: '12px 14px', display: 'flex', flexDirection: 'column', gap: 14 }}>
        {!playlistId ? (
          <VpEmpty icon={<MessageSquare size={20} />} text="Open a playlist to view comments" />
        ) : isOwner && !threadUserId && otherCommenters.length > 0 ? (
          <VpEmpty icon={<User size={20} />} text="Select a user above to view their thread" />
        ) : isLoading ? (
          <div style={{ display: 'flex', justifyContent: 'center', padding: '28px 0' }}>
            <Loader2 size={20} color="var(--color-text-muted)" style={{ animation: 'vp-spin 1s linear infinite' }} />
          </div>
        ) : topLevel.length === 0 ? (
          <VpEmpty icon={<MessageSquare size={20} />} text={isOwner && threadUser ? `No comments from @${threadUser.username} yet` : 'No comments yet — be the first!'} />
        ) : (
          topLevel.map(c => (
            <CommentThread key={c.id} comment={c} replies={replyMap[c.id] || []}
              currentUserId={user?.id} ownerId={ownerId}
              editingId={editingId} editBody={editBody}
              onReply={() => { setReplyingTo(c); setTimeout(() => textareaRef.current?.focus(), 80) }}
              onDelete={handleDelete}
              onEditStart={x => { setEditingId(x.id); setEditBody(x.body) }}
              onEditSave={x => handleEdit(x, editBody)}
              onEditCancel={() => setEditingId(null)}
              onEditBodyChange={setEditBody}
              onTsClick={handleTsClick}
              isSongActive={currentSong?.id === song.id}
            />
          ))
        )}
        <div ref={bottomRef} />
      </div>

      <CommentComposer
        ref={textareaRef}
        replyingTo={replyingTo}
        onCancelReply={() => setReplyingTo(null)}
        onPost={handlePost}
        isPosting={postMutation.isPending}
        currentSong={currentSong}
        song={song}
        playerState={playerState}
        disabled={!playlistId || (isOwner && !threadUserId && otherCommenters.length > 0)}
      />
    </div>
  )
}

function VpEmpty({ icon, text }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8, padding: '28px 0', color: 'var(--color-text-muted)', textAlign: 'center', opacity: 0.6 }}>
      {icon}{<p style={{ fontSize: '0.82rem' }}>{text}</p>}
    </div>
  )
}

/* ── MiniUserPicker ─────────────────────────────────────── */
function MiniUserPicker({ users, selected, onSelect }) {
  const [open, setOpen] = useState(false)
  const ref = useRef(null)
  useEffect(() => {
    if (!open) return
    const close = e => { if (ref.current && !ref.current.contains(e.target)) setOpen(false) }
    window.addEventListener('mousedown', close)
    return () => window.removeEventListener('mousedown', close)
  }, [open])
  return (
    <div ref={ref} style={{ position: 'relative' }}>
      <button onClick={() => setOpen(o => !o)} style={{ display: 'inline-flex', alignItems: 'center', gap: 4, padding: '3px 8px', borderRadius: 'var(--radius-full)', background: selected ? 'var(--color-accent-dim)' : 'var(--color-bg-elevated)', border: `1px solid ${selected ? 'rgba(124,58,237,0.35)' : 'var(--color-border)'}`, color: selected ? 'var(--color-accent-light)' : 'var(--color-text-secondary)', fontSize: '0.72rem', fontWeight: 500, cursor: 'pointer', fontFamily: 'var(--font-sans)' }}>
        <User size={10} />{selected ? `@${selected.username}` : 'All'}<ChevronDown size={9} />
      </button>
      {open && (
        <div style={{ position: 'absolute', right: 0, top: 'calc(100% + 5px)', background: 'var(--color-bg-elevated)', border: '1px solid var(--color-border-strong)', borderRadius: 'var(--radius-md)', minWidth: 150, zIndex: 10, boxShadow: 'var(--shadow-lg)', overflow: 'hidden' }}>
          {[null, ...users].map(u => (
            <button key={u?.id ?? 'all'} onClick={() => { onSelect(u); setOpen(false) }}
              style={{ display: 'block', width: '100%', textAlign: 'left', padding: '7px 12px', border: 'none', cursor: 'pointer', fontSize: '0.78rem', fontFamily: 'var(--font-sans)', background: (!u && !selected) || (u && selected?.id === u.id) ? 'var(--color-accent-dim)' : 'transparent', color: (!u && !selected) || (u && selected?.id === u.id) ? 'var(--color-accent-light)' : 'var(--color-text-secondary)' }}
              onMouseEnter={e => { e.currentTarget.style.background = 'var(--color-bg-hover)' }}
              onMouseLeave={e => { e.currentTarget.style.background = (!u && !selected) || (u && selected?.id === u.id) ? 'var(--color-accent-dim)' : 'transparent' }}
            >{u ? `@${u.username}` : 'All users'}</button>
          ))}
        </div>
      )}
    </div>
  )
}

/* ── Comment Thread ─────────────────────────────────────── */
function CommentThread({ comment, replies, currentUserId, ownerId, editingId, editBody, onReply, onDelete, onEditStart, onEditSave, onEditCancel, onEditBodyChange, onTsClick, isSongActive }) {
  return (
    <div>
      <CommentBubble comment={comment} currentUserId={currentUserId} ownerId={ownerId} isEditing={editingId === comment.id} editBody={editBody} onReply={onReply} onDelete={() => onDelete(comment)} onEditStart={() => onEditStart(comment)} onEditSave={() => onEditSave(comment)} onEditCancel={onEditCancel} onEditBodyChange={onEditBodyChange} onTsClick={onTsClick} isSongActive={isSongActive} />
      {replies.length > 0 && (
        <div style={{ marginLeft: 28, marginTop: 8, paddingLeft: 12, borderLeft: '2px solid var(--color-border)', display: 'flex', flexDirection: 'column', gap: 8 }}>
          {replies.map(r => <CommentBubble key={r.id} comment={r} currentUserId={currentUserId} ownerId={ownerId} isEditing={editingId === r.id} editBody={editBody} onReply={onReply} onDelete={() => onDelete(r)} onEditStart={() => onEditStart(r)} onEditSave={() => onEditSave(r)} onEditCancel={onEditCancel} onEditBodyChange={onEditBodyChange} onTsClick={onTsClick} isSongActive={isSongActive} isReply />)}
        </div>
      )}
    </div>
  )
}

function CommentBubble({ comment, currentUserId, ownerId, isEditing, editBody, onReply, onDelete, onEditStart, onEditSave, onEditCancel, onEditBodyChange, onTsClick, isSongActive, isReply = false }) {
  const isAuthor = comment.author?.id === currentUserId
  const isOwnerC = comment.author?.id === ownerId
  return (
    <div style={{ display: 'flex', gap: 8 }}>
      <div style={{ width: 24, height: 24, borderRadius: '50%', flexShrink: 0, background: isOwnerC ? 'var(--color-accent-dim)' : 'var(--color-bg-elevated)', border: `1.5px solid ${isOwnerC ? 'rgba(124,58,237,0.4)' : 'var(--color-border)'}`, display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden', marginTop: 1 }}>
        {comment.author?.avatar_url
          ? <img src={comment.author.avatar_url} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
          : <span style={{ fontSize: '0.54rem', fontWeight: 700, color: isOwnerC ? 'var(--color-accent-light)' : 'var(--color-text-secondary)' }}>{(comment.author?.display_name || comment.author?.username || '?')[0].toUpperCase()}</span>
        }
      </div>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 5, flexWrap: 'wrap', marginBottom: 2 }}>
          <span style={{ fontSize: '0.75rem', fontWeight: 600, color: isOwnerC ? 'var(--color-accent-light)' : 'var(--color-text-primary)' }}>{comment.author?.display_name || comment.author?.username || 'Unknown'}</span>
          <span style={{ fontSize: '0.65rem', color: 'var(--color-text-muted)' }}>{timeAgo(comment.created_at)}</span>
          {comment.timestamp_sec != null && (
            <button onClick={() => isSongActive && onTsClick(comment.timestamp_sec)} style={{ display: 'inline-flex', alignItems: 'center', gap: 3, padding: '1px 6px', borderRadius: 'var(--radius-full)', background: 'var(--color-accent-dim)', border: '1px solid rgba(124,58,237,0.3)', color: 'var(--color-accent-light)', fontSize: '0.65rem', fontWeight: 600, cursor: isSongActive ? 'pointer' : 'default', fontFamily: 'var(--font-sans)' }}>
              <Clock size={9} />{formatDuration(comment.timestamp_sec)}
            </button>
          )}
        </div>
        {isEditing ? (
          <div style={{ marginTop: 4 }}>
            <textarea value={editBody} onChange={e => onEditBodyChange(e.target.value)} rows={2} autoFocus style={taStyle} />
            <div style={{ display: 'flex', gap: 6, marginTop: 4 }}>
              <SmBtn onClick={onEditSave} accent><Check size={10} /> Save</SmBtn>
              <SmBtn onClick={onEditCancel}>Cancel</SmBtn>
            </div>
          </div>
        ) : (
          <p style={{ fontSize: '0.8rem', color: 'var(--color-text-secondary)', lineHeight: 1.5, wordBreak: 'break-word' }}>{comment.body}</p>
        )}
        {!isEditing && (
          <div style={{ display: 'flex', gap: 8, marginTop: 3 }}>
            {!isReply && <TxtBtn onClick={onReply}><Reply size={10} /> Reply</TxtBtn>}
            {isAuthor && <><TxtBtn onClick={onEditStart}><Edit2 size={10} /> Edit</TxtBtn><TxtBtn onClick={onDelete} danger><Trash2 size={10} /> Delete</TxtBtn></>}
          </div>
        )}
      </div>
    </div>
  )
}

/* ── Comment Composer ───────────────────────────────────── */
const CommentComposer = forwardRef(function CommentComposer({ replyingTo, onCancelReply, onPost, isPosting, currentSong, song, playerState, disabled }, ref) {
  const [body, setBody]     = useState('')
  const [tsec, setTsec]     = useState(null)
  const canTS   = currentSong?.id === song?.id && playerState.progress > 0
  const overLim = body.length > 1000

  const addTs = () => {
    if (!canTS || tsec !== null) return
    const s = Math.round(playerState.progress)
    setTsec(s)
    const tok = `[${formatDuration(s)}]`
    setBody(p => p + (p.length && !p.endsWith(' ') ? ' ' : '') + tok + ' ')
    setTimeout(() => ref?.current?.focus(), 50)
  }
  const removeTs = () => { setTsec(null); setBody(p => p.replace(/\[\d+:\d+\]\s?/g, '').trim()) }
  const submit = async () => {
    if (!body.trim() || isPosting) return
    const clean = body.replace(/\[\d+:\d+\]\s?/g, '').trim()
    if (!clean) return
    await onPost(clean, tsec)
    setBody(''); setTsec(null)
  }

  return (
    <div style={{ padding: '10px 14px 14px', borderTop: '1px solid var(--color-border)', flexShrink: 0, background: 'var(--color-bg-base)' }}>
      {replyingTo && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 5, padding: '4px 8px', background: 'var(--color-accent-dim)', border: '1px solid rgba(124,58,237,0.25)', borderRadius: 'var(--radius-sm)', marginBottom: 7, fontSize: '0.71rem', color: 'var(--color-accent-light)' }}>
          <CornerDownRight size={10} />
          <span style={{ flex: 1 }}>Replying to <strong>{replyingTo.author?.display_name || replyingTo.author?.username}</strong></span>
          <button onClick={onCancelReply} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--color-accent-light)', display: 'flex', padding: 0 }}><X size={11} /></button>
        </div>
      )}
      {tsec !== null && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 5, marginBottom: 6 }}>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3, padding: '2px 7px', background: 'var(--color-accent-dim)', border: '1px solid rgba(124,58,237,0.35)', borderRadius: 'var(--radius-full)', fontSize: '0.68rem', color: 'var(--color-accent-light)', fontWeight: 600 }}>
            <Clock size={9} />{formatDuration(tsec)}
          </span>
          <button onClick={removeTs} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--color-text-muted)', fontSize: '0.68rem', display: 'flex', alignItems: 'center', gap: 2, padding: 0, fontFamily: 'var(--font-sans)' }}><X size={10} /> remove</button>
        </div>
      )}
      <div style={{ position: 'relative' }}>
        <textarea ref={ref} value={body} onChange={e => setBody(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) submit() }} placeholder={disabled ? 'Select a user thread to reply' : replyingTo ? 'Reply… (⌘↵ send)' : 'Add a comment… (⌘↵ send)'} disabled={disabled || isPosting} rows={2} maxLength={1020} style={{ ...taStyle, paddingBottom: 34, resize: 'none', opacity: disabled ? 0.5 : 1, width: '100%' }} />
        <div style={{ position: 'absolute', bottom: 8, left: 10, right: 8, display: 'flex', alignItems: 'center', justifyContent: 'space-between', pointerEvents: disabled ? 'none' : 'all' }}>
          <button onClick={addTs} disabled={!canTS || tsec !== null || disabled} style={{ display: 'inline-flex', alignItems: 'center', gap: 3, background: 'none', border: 'none', cursor: canTS && !tsec ? 'pointer' : 'default', color: canTS && !tsec ? 'var(--color-accent-light)' : 'var(--color-text-muted)', fontSize: '0.68rem', fontWeight: 500, padding: '2px 4px', borderRadius: 'var(--radius-sm)', fontFamily: 'var(--font-sans)', opacity: (!canTS || tsec !== null) ? 0.4 : 1 }}>
            <Clock size={11} />{canTS ? formatDuration(Math.round(playerState.progress)) : 'Timestamp'}
          </button>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <span style={{ fontSize: '0.65rem', color: overLim ? 'var(--color-danger)' : 'var(--color-text-muted)' }}>{body.length}/1000</span>
            <button onClick={submit} disabled={!body.trim() || isPosting || overLim || disabled} style={{ display: 'inline-flex', alignItems: 'center', gap: 4, padding: '4px 10px', borderRadius: 'var(--radius-sm)', background: body.trim() && !overLim && !disabled ? 'var(--color-accent)' : 'var(--color-bg-elevated)', border: 'none', cursor: body.trim() && !overLim && !disabled ? 'pointer' : 'default', color: body.trim() && !overLim && !disabled ? 'white' : 'var(--color-text-muted)', fontSize: '0.75rem', fontWeight: 600, fontFamily: 'var(--font-sans)' }}>
              {isPosting ? <Loader2 size={12} style={{ animation: 'vp-spin 1s linear infinite' }} /> : <Send size={12} />}
              {isPosting ? 'Posting…' : 'Send'}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
})

/* ── Shared micro-styles ────────────────────────────────── */
function TxtBtn({ children, onClick, danger }) {
  return <button onClick={onClick} style={{ display: 'inline-flex', alignItems: 'center', gap: 3, background: 'none', border: 'none', cursor: 'pointer', color: danger ? 'var(--color-danger)' : 'var(--color-text-muted)', fontSize: '0.68rem', padding: '1px 3px', borderRadius: 'var(--radius-sm)', fontFamily: 'var(--font-sans)' }}>{children}</button>
}
function SmBtn({ children, onClick, accent }) {
  return <button onClick={onClick} style={{ display: 'inline-flex', alignItems: 'center', gap: 3, padding: '3px 8px', borderRadius: 'var(--radius-sm)', background: accent ? 'var(--color-accent)' : 'transparent', border: `1px solid ${accent ? 'transparent' : 'var(--color-border)'}`, color: accent ? 'white' : 'var(--color-text-muted)', fontSize: '0.7rem', fontWeight: 500, cursor: 'pointer', fontFamily: 'var(--font-sans)' }}>{children}</button>
}
const taStyle = { width: '100%', padding: '8px 10px', background: 'var(--color-bg-surface)', border: '1px solid var(--color-border-strong)', borderRadius: 'var(--radius-md)', color: 'var(--color-text-primary)', fontSize: '0.8rem', fontFamily: 'var(--font-sans)', outline: 'none', lineHeight: 1.5, boxSizing: 'border-box' }

function timeAgo(iso) {
  const ms = Date.now() - new Date(iso)
  const m = Math.floor(ms / 60000)
  if (m < 1) return 'just now'
  if (m < 60) return `${m}m`
  const h = Math.floor(m / 60)
  if (h < 24) return `${h}h`
  const d = Math.floor(h / 24)
  return d < 7 ? `${d}d` : new Date(iso).toLocaleDateString()
}