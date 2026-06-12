import { useState, useRef, useEffect, useCallback } from 'react'
import {
  X, Clock, Send, Reply, Trash2, Edit2, Check, ChevronDown,
  MessageSquare, Loader2, User, CornerDownRight,
} from 'lucide-react'
import { useAuth } from '@/context/AuthContext.jsx'
import { usePlayer } from '@/context/PlayerContext.jsx'
import {
  useComments,
  useCommentUsers,
  usePostComment,
  useDeleteComment,
  useEditComment,
} from '@/hooks/useComments.js'
import { formatDuration } from '@/lib/youtube.js'

/**
 * SongCommentDrawer
 * ─────────────────
 * Slide-in panel from the right showing comments for a single song.
 *
 * Props:
 *   song        {object|null}  — current song being commented on
 *   playlistId  {string}       — needed for insert + comment-users
 *   ownerId     {string}       — playlist owner's user id
 *   isOwner     {boolean}      — true if current user owns the playlist
 *   onClose     {fn}
 */
export default function SongCommentDrawer({ song, playlistId, ownerId, isOwner, onClose }) {
  const { user, profile } = useAuth()
  const { state: playerState, actions: playerActions, currentSong } = usePlayer()

  // Owner: which user's thread to view (null = no filter / pick one)
  const [threadUserId, setThreadUserId] = useState(null)
  const [userPickerOpen, setUserPickerOpen] = useState(false)

  const { data: commentUsers = [] } = useCommentUsers(isOwner ? playlistId : null)
  const { topLevel, replyMap, isLoading } = useComments(song?.id, playlistId, isOwner ? threadUserId : null)

  const postMutation   = usePostComment()
  const deleteMutation = useDeleteComment()
  const editMutation   = useEditComment()

  const [replyingTo, setReplyingTo]   = useState(null) // comment object
  const [editingId,  setEditingId]    = useState(null) // comment id
  const [editBody,   setEditBody]     = useState('')
  const textareaRef = useRef(null)
  const bottomRef   = useRef(null)

  const isOpen = !!song

  // Reset thread filter when song changes
  useEffect(() => {
    setThreadUserId(null)
    setReplyingTo(null)
    setEditingId(null)
  }, [song?.id])

  // Scroll to bottom on new comments
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [topLevel.length])

  // Focus textarea when drawer opens or reply starts
  useEffect(() => {
    if (isOpen) setTimeout(() => textareaRef.current?.focus(), 150)
  }, [isOpen, replyingTo])

  if (!isOpen) return null

  // ── Resolved thread user label ─────────────────────────
  const threadUser = commentUsers.find(u => u.id === threadUserId)

  // ── Handlers ───────────────────────────────────────────
  const handlePost = async (body, timestampSec) => {
    if (!body.trim() || !user) return
    await postMutation.mutateAsync({
      songId:       song.id,
      playlistId,
      authorId:     user.id,
      body,
      parentId:     replyingTo?.id ?? null,
      timestampSec: timestampSec ?? null,
    })
    setReplyingTo(null)
  }

  const handleDelete = async (comment) => {
    if (!window.confirm('Delete this comment?')) return
    await deleteMutation.mutateAsync({ commentId: comment.id, songId: song.id })
  }

  const handleEdit = async (comment, newBody) => {
    await editMutation.mutateAsync({ commentId: comment.id, songId: song.id, body: newBody })
    setEditingId(null)
  }

  const handleTimestampClick = (sec) => {
    // If this song is currently playing, seek to the timestamp
    if (currentSong?.id === song.id) {
      playerActions.seek(sec)
    }
  }

  // ── Owner: non-owner users who have commented ──────────
  const otherCommenters = commentUsers.filter(u => u.id !== ownerId)

  return (
    <>
      {/* Backdrop */}
      <div
        onClick={onClose}
        style={{
          position: 'fixed', inset: 0,
          background: 'rgba(0,0,0,0.45)',
          backdropFilter: 'blur(2px)',
          zIndex: 60,
          animation: 'fadeIn 0.18s ease',
        }}
      />

      {/* Drawer panel */}
      <div
        className="comment-drawer"
        style={{
          position: 'fixed',
          top: 0, right: 0, bottom: 0,
          width: '100%', maxWidth: 420,
          background: 'var(--color-bg-base)',
          borderLeft: '1px solid var(--color-border-strong)',
          zIndex: 61,
          display: 'flex',
          flexDirection: 'column',
          animation: 'slideIn 0.22s cubic-bezier(0.4, 0, 0.2, 1)',
          boxShadow: '-8px 0 32px rgba(0,0,0,0.4)',
        }}
        onClick={e => e.stopPropagation()}
      >
        {/* ── Header ──────────────────────────────────────── */}
        <div style={{ padding: '16px 20px', borderBottom: '1px solid var(--color-border)', display: 'flex', flexDirection: 'column', gap: '12px', flexShrink: 0 }}>
          <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '12px' }}>
            <div style={{ minWidth: 0 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '7px', marginBottom: '3px' }}>
                <MessageSquare size={14} color="var(--color-accent-light)" />
                <span style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--color-accent-light)', textTransform: 'uppercase', letterSpacing: '0.06em' }}>Comments</span>
              </div>
              <p style={{ fontSize: '0.9rem', fontWeight: 600, color: 'var(--color-text-primary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {song.title}
              </p>
              <p style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)' }}>
                {song.channel_name}
              </p>
            </div>
            <button
              onClick={onClose}
              style={{ background: 'none', border: 'none', color: 'var(--color-text-muted)', cursor: 'pointer', padding: '4px', display: 'flex', flexShrink: 0, borderRadius: 'var(--radius-sm)', transition: 'color var(--transition-fast)' }}
              onMouseEnter={e => (e.currentTarget.style.color = 'var(--color-text-primary)')}
              onMouseLeave={e => (e.currentTarget.style.color = 'var(--color-text-muted)')}
            >
              <X size={18} />
            </button>
          </div>

          {/* Owner user-picker */}
          {isOwner && otherCommenters.length > 0 && (
            <UserPicker
              users={otherCommenters}
              selected={threadUser}
              isOpen={userPickerOpen}
              onToggle={() => setUserPickerOpen(o => !o)}
              onSelect={(u) => { setThreadUserId(u?.id ?? null); setUserPickerOpen(false) }}
            />
          )}

          {/* Non-owner: privacy note */}
          {!isOwner && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', padding: '6px 10px', background: 'var(--color-bg-elevated)', borderRadius: 'var(--radius-sm)', border: '1px solid var(--color-border)' }}>
              <div style={{ width: 6, height: 6, borderRadius: '50%', background: 'var(--color-accent-light)', flexShrink: 0 }} />
              <span style={{ fontSize: '0.72rem', color: 'var(--color-text-muted)' }}>
                Your conversation with the playlist owner
              </span>
            </div>
          )}
        </div>

        {/* ── Thread list ──────────────────────────────────── */}
        <div style={{ flex: 1, overflowY: 'auto', padding: '16px 20px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
          {isOwner && !threadUserId && otherCommenters.length > 0 ? (
            // Owner hasn't picked a user yet
            <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '10px', color: 'var(--color-text-muted)', textAlign: 'center', padding: '40px 0' }}>
              <User size={28} style={{ opacity: 0.35 }} />
              <p style={{ fontSize: '0.875rem' }}>Select a user above to view their conversation</p>
            </div>
          ) : isLoading ? (
            <div style={{ display: 'flex', justifyContent: 'center', padding: '40px 0' }}>
              <Loader2 size={22} style={{ animation: 'spin 1s linear infinite', color: 'var(--color-text-muted)' }} />
            </div>
          ) : topLevel.length === 0 ? (
            <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '10px', color: 'var(--color-text-muted)', textAlign: 'center', padding: '40px 0' }}>
              <MessageSquare size={28} style={{ opacity: 0.3 }} />
              <p style={{ fontSize: '0.875rem' }}>
                {isOwner && threadUser
                  ? `No comments from @${threadUser.username} yet`
                  : 'No comments yet — be the first!'
                }
              </p>
            </div>
          ) : (
            topLevel.map(comment => (
              <CommentThread
                key={comment.id}
                comment={comment}
                replies={replyMap[comment.id] || []}
                currentUserId={user?.id}
                ownerId={ownerId}
                isOwner={isOwner}
                editingId={editingId}
                editBody={editBody}
                onReply={() => { setReplyingTo(comment); setTimeout(() => textareaRef.current?.focus(), 80) }}
                onDelete={handleDelete}
                onEditStart={(c) => { setEditingId(c.id); setEditBody(c.body) }}
                onEditSave={(c) => handleEdit(c, editBody)}
                onEditCancel={() => setEditingId(null)}
                onEditBodyChange={setEditBody}
                onTimestampClick={handleTimestampClick}
                isSongActive={currentSong?.id === song.id}
              />
            ))
          )}
          <div ref={bottomRef} />
        </div>

        {/* ── Composer ─────────────────────────────────────── */}
        {/* Guard: non-owner with no thread user accepted = shouldn't comment; but RLS handles it anyway */}
        <CommentComposer
          ref={textareaRef}
          replyingTo={replyingTo}
          onCancelReply={() => setReplyingTo(null)}
          onPost={handlePost}
          isPosting={postMutation.isPending}
          currentSong={currentSong}
          song={song}
          playerState={playerState}
          disabled={isOwner && !threadUserId && otherCommenters.length > 0}
        />
      </div>

      <style>{`
        @keyframes fadeIn  { from { opacity: 0 } to { opacity: 1 } }
        @keyframes slideIn { from { transform: translateX(100%) } to { transform: translateX(0) } }
        @keyframes spin    { from { transform: rotate(0deg) } to { transform: rotate(360deg) } }
      `}</style>
    </>
  )
}

// ── Owner user picker ──────────────────────────────────────
function UserPicker({ users, selected, isOpen, onToggle, onSelect }) {
  const ref = useRef(null)

  useEffect(() => {
    if (!isOpen) return
    const handler = (e) => { if (ref.current && !ref.current.contains(e.target)) onToggle() }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [isOpen])

  return (
    <div ref={ref} style={{ position: 'relative' }}>
      <button
        onClick={onToggle}
        style={{
          width: '100%', padding: '8px 12px',
          background: 'var(--color-bg-elevated)',
          border: `1px solid ${selected ? 'rgba(124,58,237,0.4)' : 'var(--color-border)'}`,
          borderRadius: 'var(--radius-md)',
          display: 'flex', alignItems: 'center', gap: '10px',
          cursor: 'pointer', color: selected ? 'var(--color-text-primary)' : 'var(--color-text-muted)',
          fontSize: '0.85rem', fontFamily: 'var(--font-sans)',
          transition: 'border-color var(--transition-fast)',
        }}
      >
        {selected ? (
          <>
            <MiniAvatar user={selected} size={22} />
            <span style={{ flex: 1, textAlign: 'left', fontWeight: 500 }}>
              {selected.display_name || `@${selected.username}`}
            </span>
          </>
        ) : (
          <span style={{ flex: 1, textAlign: 'left' }}>View conversation with…</span>
        )}
        <ChevronDown size={14} style={{ opacity: 0.5, transform: isOpen ? 'rotate(180deg)' : 'none', transition: 'transform 0.15s' }} />
      </button>

      {isOpen && (
        <div style={{
          position: 'absolute', top: '100%', left: 0, right: 0, marginTop: 4, zIndex: 10,
          background: 'var(--color-bg-elevated)',
          border: '1px solid var(--color-border-strong)',
          borderRadius: 'var(--radius-md)',
          boxShadow: 'var(--shadow-md)',
          overflow: 'hidden', maxHeight: 200, overflowY: 'auto',
        }}>
          {selected && (
            <button
              onClick={() => onSelect(null)}
              style={pickerItemStyle(false)}
              onMouseEnter={e => (e.currentTarget.style.background = 'var(--color-bg-hover)')}
              onMouseLeave={e => (e.currentTarget.style.background = 'transparent')}
            >
              <div style={{ width: 22, height: 22, borderRadius: '50%', background: 'var(--color-bg-base)', border: '1px solid var(--color-border)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <X size={11} color="var(--color-text-muted)" />
              </div>
              <span style={{ fontSize: '0.82rem', color: 'var(--color-text-muted)' }}>Clear filter</span>
            </button>
          )}
          {users.map(u => (
            <button
              key={u.id}
              onClick={() => onSelect(u)}
              style={pickerItemStyle(selected?.id === u.id)}
              onMouseEnter={e => selected?.id !== u.id && (e.currentTarget.style.background = 'var(--color-bg-hover)')}
              onMouseLeave={e => selected?.id !== u.id && (e.currentTarget.style.background = 'transparent')}
            >
              <MiniAvatar user={u} size={22} />
              <div style={{ textAlign: 'left' }}>
                <span style={{ fontSize: '0.85rem', fontWeight: 500, color: 'var(--color-text-primary)', display: 'block' }}>
                  {u.display_name || u.username}
                </span>
                {u.display_name && (
                  <span style={{ fontSize: '0.72rem', color: 'var(--color-text-muted)' }}>@{u.username}</span>
                )}
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

const pickerItemStyle = (active) => ({
  width: '100%', padding: '9px 12px',
  background: active ? 'var(--color-accent-dim)' : 'transparent',
  border: 'none', display: 'flex', alignItems: 'center', gap: '10px',
  cursor: 'pointer', fontFamily: 'var(--font-sans)',
  transition: 'background var(--transition-fast)',
})

// ── Comment thread (top-level + replies) ───────────────────
function CommentThread({ comment, replies, currentUserId, ownerId, isOwner, editingId, editBody, onReply, onDelete, onEditStart, onEditSave, onEditCancel, onEditBodyChange, onTimestampClick, isSongActive }) {
  return (
    <div>
      <CommentBubble
        comment={comment}
        currentUserId={currentUserId}
        ownerId={ownerId}
        isEditing={editingId === comment.id}
        editBody={editBody}
        onReply={onReply}
        onDelete={onDelete}
        onEditStart={onEditStart}
        onEditSave={onEditSave}
        onEditCancel={onEditCancel}
        onEditBodyChange={onEditBodyChange}
        onTimestampClick={onTimestampClick}
        isSongActive={isSongActive}
      />

      {replies.length > 0 && (
        <div style={{ marginLeft: 28, marginTop: 8, display: 'flex', flexDirection: 'column', gap: '8px', borderLeft: '2px solid var(--color-border)', paddingLeft: 12 }}>
          {replies.map(reply => (
            <CommentBubble
              key={reply.id}
              comment={reply}
              currentUserId={currentUserId}
              ownerId={ownerId}
              isReply
              isEditing={editingId === reply.id}
              editBody={editBody}
              onDelete={onDelete}
              onEditStart={onEditStart}
              onEditSave={onEditSave}
              onEditCancel={onEditCancel}
              onEditBodyChange={onEditBodyChange}
              onTimestampClick={onTimestampClick}
              isSongActive={isSongActive}
            />
          ))}
        </div>
      )}
    </div>
  )
}

// ── Single comment bubble ──────────────────────────────────
function CommentBubble({ comment, currentUserId, ownerId, isReply = false, isEditing, editBody, onReply, onDelete, onEditStart, onEditSave, onEditCancel, onEditBodyChange, onTimestampClick, isSongActive }) {
  const [hovered, setHovered] = useState(false)
  const isOwnerComment  = comment.author.id === ownerId
  const isMyComment     = comment.author.id === currentUserId
  const edited          = comment.updated_at !== comment.created_at
  const editRef         = useRef(null)

  useEffect(() => {
    if (isEditing) editRef.current?.focus()
  }, [isEditing])

  return (
    <div
      style={{ display: 'flex', gap: '9px', alignItems: 'flex-start' }}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      {/* Avatar */}
      <MiniAvatar user={comment.author} size={28} isOwner={isOwnerComment} />

      <div style={{ flex: 1, minWidth: 0 }}>
        {/* Author + time */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '7px', marginBottom: '4px', flexWrap: 'wrap' }}>
          <span style={{ fontSize: '0.8rem', fontWeight: 600, color: isOwnerComment ? 'var(--color-accent-light)' : 'var(--color-text-primary)' }}>
            {comment.author.display_name || comment.author.username}
            {isOwnerComment && <span style={{ fontSize: '0.68rem', fontWeight: 500, marginLeft: 4, opacity: 0.8 }}> · owner</span>}
          </span>
          <span style={{ fontSize: '0.7rem', color: 'var(--color-text-muted)' }}>
            {timeAgo(comment.created_at)}
            {edited && <span style={{ marginLeft: 4, opacity: 0.6 }}>(edited)</span>}
          </span>

          {/* Timestamp chip */}
          {comment.timestamp_sec !== null && comment.timestamp_sec !== undefined && (
            <button
              onClick={() => onTimestampClick(comment.timestamp_sec)}
              title={isSongActive ? `Jump to ${formatDuration(comment.timestamp_sec)}` : 'Timestamp (play this song to seek)'}
              style={{
                display: 'inline-flex', alignItems: 'center', gap: '3px',
                padding: '1px 7px', borderRadius: 'var(--radius-full)',
                background: isSongActive ? 'var(--color-accent-dim)' : 'var(--color-bg-elevated)',
                border: `1px solid ${isSongActive ? 'rgba(124,58,237,0.35)' : 'var(--color-border)'}`,
                color: isSongActive ? 'var(--color-accent-light)' : 'var(--color-text-muted)',
                fontSize: '0.7rem', fontWeight: 600, cursor: isSongActive ? 'pointer' : 'default',
                fontFamily: 'var(--font-sans)',
                transition: 'all var(--transition-fast)',
              }}
            >
              <Clock size={9} />
              {formatDuration(comment.timestamp_sec)}
            </button>
          )}
        </div>

        {/* Body / edit */}
        {isEditing ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
            <textarea
              ref={editRef}
              value={editBody}
              onChange={e => onEditBodyChange(e.target.value)}
              onKeyDown={e => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) onEditSave(comment) }}
              rows={2}
              style={textareaStyle}
            />
            <div style={{ display: 'flex', gap: '6px' }}>
              <ActionBtn onClick={() => onEditSave(comment)} variant="accent"><Check size={12} /> Save</ActionBtn>
              <ActionBtn onClick={onEditCancel}><X size={12} /> Cancel</ActionBtn>
            </div>
          </div>
        ) : (
          <p style={{ fontSize: '0.875rem', color: 'var(--color-text-primary)', lineHeight: 1.55, wordBreak: 'break-word', margin: 0 }}>
            {comment.body}
          </p>
        )}

        {/* Actions row — appears on hover */}
        {!isEditing && hovered && (
          <div style={{ display: 'flex', gap: '4px', marginTop: '5px', alignItems: 'center' }}>
            {!isReply && onReply && (
              <ActionBtn onClick={onReply}><Reply size={11} /> Reply</ActionBtn>
            )}
            {isMyComment && (
              <>
                <ActionBtn onClick={() => onEditStart(comment)}><Edit2 size={11} /> Edit</ActionBtn>
                <ActionBtn onClick={() => onDelete(comment)} variant="danger"><Trash2 size={11} /> Delete</ActionBtn>
              </>
            )}
            {/* Owner can delete any comment */}
            {!isMyComment && currentUserId === ownerId && (
              <ActionBtn onClick={() => onDelete(comment)} variant="danger"><Trash2 size={11} /> Delete</ActionBtn>
            )}
          </div>
        )}
      </div>
    </div>
  )
}

// ── Composer ───────────────────────────────────────────────
import { forwardRef } from 'react'

const CommentComposer = forwardRef(function CommentComposer({ replyingTo, onCancelReply, onPost, isPosting, currentSong, song, playerState, disabled }, ref) {
  const [body,         setBody]         = useState('')
  const [timestampSec, setTimestampSec] = useState(null)

  const canAddTimestamp = currentSong?.id === song?.id && playerState.status !== 'idle'

  const handleAddTimestamp = () => {
    const sec = Math.round(playerState.progress)
    setTimestampSec(sec)
    // Insert a visual token into the textarea value
    const token = `[${formatDuration(sec)}]`
    setBody(prev => prev + (prev.length && !prev.endsWith(' ') ? ' ' : '') + token + ' ')
    setTimeout(() => ref.current?.focus(), 50)
  }

  const handleRemoveTimestamp = () => {
    setTimestampSec(null)
    // Strip the timestamp token from the body
    setBody(prev => prev.replace(/\[\d+:\d+\]\s?/g, '').trim())
  }

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) handleSubmit()
  }

  const handleSubmit = async () => {
    if (!body.trim() || isPosting) return
    // Strip the timestamp visual token from body before saving
    const cleanBody = body.replace(/\[\d+:\d+\]\s?/g, '').trim()
    if (!cleanBody) return
    await onPost(cleanBody, timestampSec)
    setBody('')
    setTimestampSec(null)
  }

  const charCount = body.length
  const overLimit = charCount > 1000

  return (
    <div style={{ padding: '14px 20px 20px', borderTop: '1px solid var(--color-border)', flexShrink: 0, background: 'var(--color-bg-base)' }}>
      {/* Replying-to banner */}
      {replyingTo && (
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '6px 10px', background: 'var(--color-accent-dim)', border: '1px solid rgba(124,58,237,0.25)', borderRadius: 'var(--radius-sm)', marginBottom: '10px', fontSize: '0.78rem', color: 'var(--color-accent-light)' }}>
          <CornerDownRight size={12} />
          <span style={{ flex: 1 }}>Replying to <strong>{replyingTo.author.display_name || replyingTo.author.username}</strong></span>
          <button onClick={onCancelReply} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--color-accent-light)', display: 'flex', padding: '0' }}>
            <X size={13} />
          </button>
        </div>
      )}

      {/* Timestamp chip (if added) */}
      {timestampSec !== null && (
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '8px' }}>
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', padding: '3px 9px', background: 'var(--color-accent-dim)', border: '1px solid rgba(124,58,237,0.35)', borderRadius: 'var(--radius-full)', fontSize: '0.75rem', color: 'var(--color-accent-light)', fontWeight: 600 }}>
            <Clock size={11} />
            {formatDuration(timestampSec)}
          </div>
          <button onClick={handleRemoveTimestamp} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--color-text-muted)', fontSize: '0.72rem', display: 'flex', alignItems: 'center', gap: '3px', padding: '0', fontFamily: 'var(--font-sans)' }}>
            <X size={11} /> remove
          </button>
        </div>
      )}

      <div style={{ position: 'relative' }}>
        <textarea
          ref={ref}
          value={body}
          onChange={e => setBody(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder={
            disabled
              ? 'Select a user thread above to reply'
              : replyingTo
                ? `Reply to ${replyingTo.author.display_name || '@' + replyingTo.author.username}… (⌘↵ to send)`
                : 'Add a comment… (⌘↵ to send)'
          }
          disabled={disabled || isPosting}
          rows={3}
          maxLength={1020}
          style={{ ...textareaStyle, paddingBottom: 36, resize: 'none', opacity: disabled ? 0.5 : 1 }}
        />

        {/* Bottom toolbar inside textarea */}
        <div style={{ position: 'absolute', bottom: 8, left: 10, right: 8, display: 'flex', alignItems: 'center', justifyContent: 'space-between', pointerEvents: disabled ? 'none' : 'all' }}>
          {/* Timestamp button */}
          <button
            onClick={handleAddTimestamp}
            disabled={!canAddTimestamp || timestampSec !== null || disabled}
            title={canAddTimestamp ? `Attach timestamp ${formatDuration(Math.round(playerState.progress))}` : 'Play this song to attach a timestamp'}
            style={{
              display: 'inline-flex', alignItems: 'center', gap: '5px',
              background: 'none', border: 'none', cursor: canAddTimestamp && timestampSec === null ? 'pointer' : 'default',
              color: canAddTimestamp && timestampSec === null ? 'var(--color-accent-light)' : 'var(--color-text-muted)',
              fontSize: '0.75rem', fontWeight: 500, padding: '3px 6px',
              borderRadius: 'var(--radius-sm)', fontFamily: 'var(--font-sans)',
              opacity: (!canAddTimestamp || timestampSec !== null) ? 0.4 : 1,
              transition: 'color var(--transition-fast)',
            }}
          >
            <Clock size={13} />
            {canAddTimestamp ? formatDuration(Math.round(playerState.progress)) : 'Timestamp'}
          </button>

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            {/* Char count */}
            <span style={{ fontSize: '0.7rem', color: overLimit ? 'var(--color-danger)' : 'var(--color-text-muted)' }}>
              {charCount}/1000
            </span>

            {/* Send */}
            <button
              onClick={handleSubmit}
              disabled={!body.trim() || isPosting || overLimit || disabled}
              style={{
                display: 'inline-flex', alignItems: 'center', gap: '5px',
                padding: '5px 12px', borderRadius: 'var(--radius-sm)',
                background: body.trim() && !overLimit && !disabled ? 'var(--color-accent)' : 'var(--color-bg-elevated)',
                border: 'none', cursor: body.trim() && !overLimit && !disabled ? 'pointer' : 'default',
                color: body.trim() && !overLimit && !disabled ? 'white' : 'var(--color-text-muted)',
                fontSize: '0.8rem', fontWeight: 600, fontFamily: 'var(--font-sans)',
                transition: 'all var(--transition-fast)',
              }}
            >
              {isPosting
                ? <Loader2 size={13} style={{ animation: 'spin 1s linear infinite' }} />
                : <Send size={13} />
              }
              {isPosting ? 'Posting…' : 'Send'}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
})

// ── Shared micro-components ────────────────────────────────
function MiniAvatar({ user, size = 28, isOwner = false }) {
  return (
    <div style={{
      width: size, height: size, borderRadius: '50%',
      background: isOwner ? 'var(--color-accent-dim)' : 'var(--color-bg-elevated)',
      border: `1.5px solid ${isOwner ? 'rgba(124,58,237,0.4)' : 'var(--color-border)'}`,
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      overflow: 'hidden', flexShrink: 0,
    }}>
      {user?.avatar_url
        ? <img src={user.avatar_url} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
        : <span style={{ fontSize: size * 0.38, fontWeight: 700, color: isOwner ? 'var(--color-accent-light)' : 'var(--color-text-secondary)' }}>
            {(user?.display_name || user?.username || '?')[0].toUpperCase()}
          </span>
      }
    </div>
  )
}

function ActionBtn({ children, onClick, variant }) {
  const isAccent = variant === 'accent'
  const isDanger = variant === 'danger'
  return (
    <button
      onClick={onClick}
      style={{
        display: 'inline-flex', alignItems: 'center', gap: '4px',
        padding: '3px 8px', borderRadius: 'var(--radius-sm)',
        background: 'transparent',
        border: `1px solid ${isAccent ? 'rgba(124,58,237,0.3)' : isDanger ? 'rgba(239,68,68,0.2)' : 'var(--color-border)'}`,
        color: isAccent ? 'var(--color-accent-light)' : isDanger ? 'var(--color-danger)' : 'var(--color-text-muted)',
        fontSize: '0.72rem', fontWeight: 500, cursor: 'pointer',
        fontFamily: 'var(--font-sans)',
        transition: 'all var(--transition-fast)',
      }}
      onMouseEnter={e => (e.currentTarget.style.background = isAccent ? 'var(--color-accent-dim)' : isDanger ? 'rgba(239,68,68,0.08)' : 'var(--color-bg-hover)')}
      onMouseLeave={e => (e.currentTarget.style.background = 'transparent')}
    >
      {children}
    </button>
  )
}

const textareaStyle = {
  width: '100%',
  padding: '10px 12px',
  background: 'var(--color-bg-surface)',
  border: '1px solid var(--color-border-strong)',
  borderRadius: 'var(--radius-md)',
  color: 'var(--color-text-primary)',
  fontSize: '0.875rem',
  fontFamily: 'var(--font-sans)',
  outline: 'none',
  lineHeight: 1.55,
  boxSizing: 'border-box',
  resize: 'vertical',
  transition: 'border-color var(--transition-fast)',
}

function timeAgo(iso) {
  const diff = Date.now() - new Date(iso).getTime()
  const m = Math.floor(diff / 60000)
  if (m < 1)   return 'just now'
  if (m < 60)  return `${m}m`
  const h = Math.floor(m / 60)
  if (h < 24)  return `${h}h`
  const d = Math.floor(h / 24)
  if (d < 7)   return `${d}d`
  return new Date(iso).toLocaleDateString()
}
