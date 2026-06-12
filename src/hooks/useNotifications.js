import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useEffect } from 'react'
import { supabase } from '@/lib/supabase.js'

/**
 * useNotifications.js
 * ───────────────────
 * Hooks:
 *   useNotifications(userId)    – paginated list for the page
 *   useUnreadCount(userId)      – live badge count for the bell
 *   useMarkRead()               – mark one or all as read
 *   useDeleteNotification()     – remove a single notification
 */

const NOTIF_SELECT = `
  id,
  type,
  is_read,
  created_at,
  comment_id,
  song_id,
  playlist_id,
  song_title,
  playlist_title,
  comment_body,
  actor:profiles!notifications_actor_id_fkey (
    id,
    username,
    display_name,
    avatar_url
  )
`

// ── Full list ──────────────────────────────────────────────
export function useNotifications(userId) {
  const qc  = useQueryClient()
  const key = ['notifications', userId]

  const query = useQuery({
    queryKey: key,
    queryFn: async () => {
      if (!userId) return []
      const { data, error } = await supabase
        .from('notifications')
        .select(NOTIF_SELECT)
        .eq('recipient_id', userId)
        .order('created_at', { ascending: false })
        .limit(60)

      if (error) throw error
      return data ?? []
    },
    enabled: !!userId,
  })

  // Real-time: invalidate on any change to this user's notifications
  useEffect(() => {
    if (!userId) return
    const channel = supabase
      .channel(`notifications:${userId}`)
      .on('postgres_changes', {
        event: '*',
        schema: 'public',
        table: 'notifications',
        filter: `recipient_id=eq.${userId}`,
      }, () => {
        qc.invalidateQueries({ queryKey: key })
        qc.invalidateQueries({ queryKey: ['unread-count', userId] })
      })
      .subscribe()

    return () => { supabase.removeChannel(channel) }
  }, [userId])

  return query
}

// ── Unread count only (lightweight — used by the bell) ─────
export function useUnreadCount(userId) {
  const qc  = useQueryClient()
  const key = ['unread-count', userId]

  const query = useQuery({
    queryKey: key,
    queryFn: async () => {
      if (!userId) return 0
      const { count, error } = await supabase
        .from('notifications')
        .select('id', { count: 'exact', head: true })
        .eq('recipient_id', userId)
        .eq('is_read', false)

      if (error) throw error
      return count ?? 0
    },
    enabled: !!userId,
    staleTime: 30_000,
  })

  return query
}

// ── Mark as read ───────────────────────────────────────────
export function useMarkRead() {
  const qc = useQueryClient()

  return useMutation({
    mutationFn: async ({ notifId, userId, markAll = false }) => {
      if (markAll) {
        const { error } = await supabase
          .from('notifications')
          .update({ is_read: true })
          .eq('recipient_id', userId)
          .eq('is_read', false)
        if (error) throw error
      } else {
        const { error } = await supabase
          .from('notifications')
          .update({ is_read: true })
          .eq('id', notifId)
        if (error) throw error
      }
    },
    onSuccess: (_d, vars) => {
      qc.invalidateQueries({ queryKey: ['notifications',   vars.userId] })
      qc.invalidateQueries({ queryKey: ['unread-count',    vars.userId] })
    },
  })
}

// ── Delete a single notification ───────────────────────────
export function useDeleteNotification() {
  const qc = useQueryClient()

  return useMutation({
    mutationFn: async ({ notifId }) => {
      const { error } = await supabase
        .from('notifications')
        .delete()
        .eq('id', notifId)
      if (error) throw error
    },
    onSuccess: (_d, vars) => {
      // Optimistically remove from cache
      qc.setQueriesData({ queryKey: ['notifications'] }, (old) =>
        Array.isArray(old) ? old.filter(n => n.id !== vars.notifId) : old
      )
      qc.invalidateQueries({ queryKey: ['unread-count'] })
    },
  })
}
