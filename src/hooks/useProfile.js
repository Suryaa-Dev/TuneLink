import { useQuery } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase.js'

/**
 * useProfile
 * ──────────
 * Fetches a public profile row by username.
 * Used on /u/:username (PublicProfilePage).
 *
 * @param {string} username
 * @returns TanStack Query result with data: profile row | null
 */
export function useProfile(username) {
  return useQuery({
    queryKey: ['profile', username],
    queryFn: async () => {
      if (!username) return null

      const { data, error } = await supabase
        .from('profiles')
        .select('id, username, display_name, bio, avatar_url, created_at')
        .eq('username', username)
        .single()

      if (error) {
        if (error.code === 'PGRST116') return null  // not found
        throw error
      }
      return data
    },
    enabled: !!username,
    staleTime: 1000 * 60 * 5,
  })
}

/**
 * useProfileById
 * ──────────────
 * Fetches a profile row by user UUID.
 * Used internally when we have the ID but not the username.
 */
export function useProfileById(userId) {
  return useQuery({
    queryKey: ['profile-by-id', userId],
    queryFn: async () => {
      if (!userId) return null
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', userId)
        .single()

      if (error) throw error
      return data
    },
    enabled: !!userId,
    staleTime: 1000 * 60 * 5,
  })
}
