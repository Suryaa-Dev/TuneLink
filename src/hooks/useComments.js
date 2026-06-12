import { useQuery, useMutation, useQueryClient, useInfiniteQuery } from '@tanstack/react-query'
import { useEffect } from 'react'
import { supabase } from '@/lib/supabase.js'

/**
 * useComments.js
 * ──────────────
 * All comment-related hooks.
 *
 * Privacy model enforced at DB level via RLS, but also respected here:
 *   - Owner: pass threadUserId to filter a specific user's thread
 *   - Invited user: always sees only their own thread (RLS guarantees this)
 *
 * Hooks:
 *   useComments(songId, playlistId, threadUserId?)
 *   useCommentUsers(playlistId)    – owner only: list of users who commented
 *   usePostComment()
 *   useDeleteComment()
 *   useEditComment()
 */

const COMMENT_SELECT = `
  id,
  body,
  timestamp_sec,
  parent_id,
  created_at,
  updated_at,
  author:profiles!song_comments_author_id_fkey (
    id,
    username,
    display_name,
    avatar_url
  )
`

// ── Main comments query ────────────────────────────────────
/**
 * @param {string}      songId
 * @param {string}      playlistId
 * @param {string|null} threadUserId — owner passes a user id to filter;
 *                                     non-owners leave null (RLS handles it)
 */
export function useComments(songId, playlistId, threadUserId = null) {
  const qc = useQueryClient()
  const key = ['comments', songId, threadUserId]

  const query = useQuery({
    queryKey: key,
    queryFn: async () => {
      if (!songId) return []

      let q = supabase
        .from('song_comments')
        .select(COMMENT_SELECT)
        .eq('song_id', songId)
        .order('created_at', { ascending: true })

      // Owner filtering a specific user thread
      // Show comments where author = threadUser OR (reply from owner where parent belongs to threadUser)
      // RLS already scopes non-owners to their own data — this is an extra UI filter for the owner.
      if (threadUserId) {
        q = q.or(`author_id.eq.${threadUserId},and(parent_id.not.is.null,author_id.not.eq.${threadUserId})`)
      }

      const { data, error } = await q
      if (error) throw error

      // If we're filtering by threadUser, keep only:
      //   - top-level comments by threadUser
      //   - replies from anyone whose parent is a threadUser comment
      if (threadUserId) {
        const threadUserTopIds = new Set(
          (data || [])
            .filter(c => c.parent_id === null && c.author.id === threadUserId)
            .map(c => c.id)
        )
        return (data || []).filter(c =>
          (c.parent_id === null && c.author.id === threadUserId) ||
          (c.parent_id !== null && threadUserTopIds.has(c.parent_id)) ||
          (c.parent_id !== null && c.author.id !== threadUserId) // owner replies
        )
      }

      return data || []
    },
    enabled: !!songId,
  })

  // ── Real-time subscription ─────────────────────────────
  useEffect(() => {
    if (!songId) return

    const channel = supabase
      .channel(`comments:${songId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'song_comments',
          filter: `song_id=eq.${songId}`,
        },
        () => {
          // Invalidate and refetch on any change
          qc.invalidateQueries({ queryKey: key })
        }
      )
      .subscribe()

    return () => { supabase.removeChannel(channel) }
  }, [songId, threadUserId])

  // ── Organize into threads ──────────────────────────────
  const comments  = query.data || []
  const topLevel  = comments.filter(c => c.parent_id === null)
  const replyMap  = {}
  comments.filter(c => c.parent_id !== null).forEach(c => {
    if (!replyMap[c.parent_id]) replyMap[c.parent_id] = []
    replyMap[c.parent_id].push(c)
  })

  return { ...query, topLevel, replyMap, allComments: comments }
}

// ── List of users who have commented (owner only) ─────────
export function useCommentUsers(playlistId) {
  return useQuery({
    queryKey: ['comment-users', playlistId],
    queryFn: async () => {
      if (!playlistId) return []
      const { data, error } = await supabase
        .from('song_comments')
        .select(`author:profiles!song_comments_author_id_fkey (id, username, display_name, avatar_url)`)
        .eq('playlist_id', playlistId)

      if (error) throw error

      // Deduplicate by user id, exclude the owner themselves
      const seen = new Set()
      const users = []
      for (const row of (data || [])) {
        if (row.author && !seen.has(row.author.id)) {
          seen.add(row.author.id)
          users.push(row.author)
        }
      }
      return users
    },
    enabled: !!playlistId,
  })
}

// ── Post a comment ─────────────────────────────────────────
export function usePostComment() {
  const qc = useQueryClient()

  return useMutation({
    mutationFn: async ({ songId, playlistId, authorId, body, parentId = null, timestampSec = null }) => {
      const { data, error } = await supabase
        .from('song_comments')
        .insert({
          song_id:       songId,
          playlist_id:   playlistId,
          author_id:     authorId,
          body:          body.trim(),
          parent_id:     parentId,
          timestamp_sec: timestampSec,
        })
        .select(COMMENT_SELECT)
        .single()

      if (error) throw error
      return data
    },
    onSuccess: (_data, vars) => {
      qc.invalidateQueries({ queryKey: ['comments', vars.songId] })
      qc.invalidateQueries({ queryKey: ['comment-users', vars.playlistId] })
    },
  })
}

// ── Delete a comment ───────────────────────────────────────
export function useDeleteComment() {
  const qc = useQueryClient()

  return useMutation({
    mutationFn: async ({ commentId, songId }) => {
      const { error } = await supabase
        .from('song_comments')
        .delete()
        .eq('id', commentId)
      if (error) throw error
      return { commentId, songId }
    },
    onSuccess: (_data, vars) => {
      qc.invalidateQueries({ queryKey: ['comments', vars.songId] })
    },
  })
}

// ── Edit a comment ─────────────────────────────────────────
export function useEditComment() {
  const qc = useQueryClient()

  return useMutation({
    mutationFn: async ({ commentId, songId, body }) => {
      const { data, error } = await supabase
        .from('song_comments')
        .update({ body: body.trim(), updated_at: new Date().toISOString() })
        .eq('id', commentId)
        .select(COMMENT_SELECT)
        .single()
      if (error) throw error
      return data
    },
    onSuccess: (_data, vars) => {
      qc.invalidateQueries({ queryKey: ['comments', vars.songId] })
    },
  })
}
