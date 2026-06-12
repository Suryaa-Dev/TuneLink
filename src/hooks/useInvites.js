import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase.js'

/**
 * useInvites.js
 * ─────────────
 * All invite-related hooks for Milestone 5.
 *
 * Hooks exported:
 *   useIncomingInvites(userId)      – invites sent TO me (pending + resolved)
 *   useOutgoingInvites(userId)      – invites sent BY me
 *   useSendInvite()                 – mutation: send invite by username or email
 *   useRespondToInvite()            – mutation: accept or decline
 *   useCancelInvite()               – mutation: inviter cancels a pending invite
 *   useSearchUser(query)            – look up a user by username for invite targeting
 */

// ── Incoming invites ───────────────────────────────────────
export function useIncomingInvites(userId) {
  return useQuery({
    queryKey: ['invites', 'incoming', userId],
    queryFn: async () => {
      if (!userId) return []
      const { data, error } = await supabase
        .from('playlist_invites')
        .select(`
          id,
          status,
          created_at,
          updated_at,
          playlist:playlists (
            id,
            title,
            thumbnail_url,
            visibility
          ),
          inviter:profiles!playlist_invites_inviter_id_fkey (
            id,
            username,
            display_name,
            avatar_url
          )
        `)
        .eq('invitee_id', userId)
        .order('created_at', { ascending: false })

      if (error) throw error
      return data ?? []
    },
    enabled: !!userId,
  })
}

// ── Outgoing invites ───────────────────────────────────────
export function useOutgoingInvites(userId) {
  return useQuery({
    queryKey: ['invites', 'outgoing', userId],
    queryFn: async () => {
      if (!userId) return []
      const { data, error } = await supabase
        .from('playlist_invites')
        .select(`
          id,
          status,
          invitee_email,
          created_at,
          updated_at,
          playlist:playlists (
            id,
            title,
            thumbnail_url,
            visibility
          ),
          invitee:profiles!playlist_invites_invitee_id_fkey (
            id,
            username,
            display_name,
            avatar_url
          )
        `)
        .eq('inviter_id', userId)
        .order('created_at', { ascending: false })

      if (error) throw error
      return data ?? []
    },
    enabled: !!userId,
  })
}

// ── Send invite ────────────────────────────────────────────
/**
 * useSendInvite
 * Mutation: send an invite to a user by username or email.
 *
 * Variables:
 *   { playlistId, inviterId, target }
 *   target — { type: 'username', value: 'john' } | { type: 'email', value: 'john@x.com' }
 */
export function useSendInvite() {
  const qc = useQueryClient()

  return useMutation({
    mutationFn: async ({ playlistId, inviterId, target }) => {
      let inviteeId = null
      let inviteeEmail = null

      if (target.type === 'username') {
        // Resolve username → user UUID
        const { data: profile, error: profileErr } = await supabase
          .from('profiles')
          .select('id')
          .eq('username', target.value.replace(/^@/, '').trim())
          .single()

        if (profileErr || !profile) {
          throw new Error(`No user found with username @${target.value}`)
        }
        if (profile.id === inviterId) {
          throw new Error("You can't invite yourself.")
        }
        inviteeId = profile.id
      } else {
        inviteeEmail = target.value.trim().toLowerCase()
      }

      const row = {
        playlist_id: playlistId,
        inviter_id: inviterId,
        ...(inviteeId    ? { invitee_id: inviteeId }       : {}),
        ...(inviteeEmail ? { invitee_email: inviteeEmail } : {}),
        status: 'pending',
      }

      const { data, error } = await supabase
        .from('playlist_invites')
        .insert(row)
        .select()
        .single()

      if (error) {
        // Unique constraint → already invited
        if (error.code === '23505') throw new Error('This user is already invited to that playlist.')
        throw error
      }
      return data
    },

    onSuccess: (_data, variables) => {
      qc.invalidateQueries({ queryKey: ['invites', 'outgoing', variables.inviterId] })
    },
  })
}

// ── Respond to invite (accept / decline) ──────────────────
export function useRespondToInvite() {
  const qc = useQueryClient()

  return useMutation({
    mutationFn: async ({ inviteId, userId, response }) => {
      // response: 'accepted' | 'declined'
      const { data, error } = await supabase
        .from('playlist_invites')
        .update({ status: response, updated_at: new Date().toISOString() })
        .eq('id', inviteId)
        .eq('invitee_id', userId) // RLS guard — only the invitee can respond
        .select()
        .single()

      if (error) throw error
      return data
    },

    onSuccess: (_data, variables) => {
      qc.invalidateQueries({ queryKey: ['invites', 'incoming', variables.userId] })
    },
  })
}

// ── Cancel invite (inviter retracts) ──────────────────────
export function useCancelInvite() {
  const qc = useQueryClient()

  return useMutation({
    mutationFn: async ({ inviteId, inviterId }) => {
      const { error } = await supabase
        .from('playlist_invites')
        .delete()
        .eq('id', inviteId)
        .eq('inviter_id', inviterId)

      if (error) throw error
      return { inviteId }
    },

    onSuccess: (_data, variables) => {
      qc.invalidateQueries({ queryKey: ['invites', 'outgoing', variables.inviterId] })
    },
  })
}

// ── Search user by username (for invite targeting) ────────
export function useSearchUser(query) {
  return useQuery({
    queryKey: ['user-search', query],
    queryFn: async () => {
      if (!query || query.length < 2) return []
      const clean = query.replace(/^@/, '').trim()

      const { data, error } = await supabase
        .from('profiles')
        .select('id, username, display_name, avatar_url')
        .ilike('username', `${clean}%`)
        .limit(6)

      if (error) throw error
      return data ?? []
    },
    enabled: query?.length >= 2,
    staleTime: 10_000,
  })
}

// ── User's own playlists (for invite modal selector) ──────
export function useOwnerPlaylists(ownerId) {
  return useQuery({
    queryKey: ['owner-playlists-invite', ownerId],
    queryFn: async () => {
      if (!ownerId) return []
      const { data, error } = await supabase
        .from('playlists')
        .select('id, title, thumbnail_url, visibility')
        .eq('owner_id', ownerId)
        .in('visibility', ['invite_only', 'private'])
        .order('title', { ascending: true })

      if (error) throw error
      return data ?? []
    },
    enabled: !!ownerId,
  })
}
