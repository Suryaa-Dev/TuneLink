import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase.js'
import {
  fetchPlaylistMeta,
  fetchAllPlaylistItems,
  extractPlaylistId,
} from '@/lib/youtube.js'

/**
 * usePlaylists
 * ────────────
 * Fetches all playlists owned by the current user.
 * @param {string} ownerId — UUID of the authenticated user
 */
export function usePlaylists(ownerId) {
  return useQuery({
    queryKey: ['playlists', ownerId],
    queryFn: async () => {
      if (!ownerId) return []
      const { data, error } = await supabase
        .from('playlists')
        .select('*, songs(count)')
        .eq('owner_id', ownerId)
        .order('created_at', { ascending: false })

      if (error) throw error
      return data
    },
    enabled: !!ownerId,
  })
}

/**
 * usePlaylist
 * ───────────
 * Fetches a single playlist + its songs by playlist UUID.
 */
export function usePlaylist(playlistId) {
  return useQuery({
    queryKey: ['playlist', playlistId],
    queryFn: async () => {
      if (!playlistId) return null
      const { data, error } = await supabase
        .from('playlists')
        .select(`
          *,
          songs (
            id,
            youtube_video_id,
            title,
            channel_name,
            thumbnail_url,
            duration_seconds,
            position
          )
        `)
        .eq('id', playlistId)
        .order('position', { referencedTable: 'songs', ascending: true })
        .single()

      if (error) {
        if (error.code === 'PGRST116') return null
        throw error
      }
      return data
    },
    enabled: !!playlistId,
  })
}

/**
 * usePublicPlaylists
 * ──────────────────
 * Fetches public playlists for a profile (used on public profile page).
 * @param {string} profileId — UUID of the profile owner
 */
export function usePublicPlaylists(profileId) {
  return useQuery({
    queryKey: ['public-playlists', profileId],
    queryFn: async () => {
      if (!profileId) return []
      const { data, error } = await supabase
        .from('playlists')
        .select('id, title, thumbnail_url, song_count, visibility, updated_at')
        .eq('owner_id', profileId)
        .eq('visibility', 'public')
        .order('created_at', { ascending: false })

      if (error) throw error
      return data
    },
    enabled: !!profileId,
  })
}

/**
 * useImportPlaylist
 * ─────────────────
 * Mutation: import a YouTube playlist by URL.
 * Steps:
 *  1. Extract playlist ID from URL
 *  2. Fetch metadata from YouTube Data API
 *  3. Upsert playlist row in Supabase
 *  4. Fetch all videos from YouTube Data API
 *  5. Upsert songs in Supabase
 *  6. Update playlist song_count + synced_at
 */
export function useImportPlaylist() {
  const qc = useQueryClient()

  return useMutation({
    mutationFn: async ({ url, ownerId, visibility = 'private' }) => {
      // ── Step 1: Extract ID ──────────────────────────────
      const ytId = extractPlaylistId(url)
      if (!ytId) throw new Error('Could not find a playlist ID in that URL. Make sure it contains ?list=…')

      // ── Step 2: Fetch playlist metadata ────────────────
      const meta = await fetchPlaylistMeta(ytId)

      // ── Step 3: Upsert playlist row ─────────────────────
      const { data: playlist, error: plErr } = await supabase
        .from('playlists')
        .upsert({
          owner_id:      ownerId,
          youtube_id:    meta.id,
          title:         meta.title,
          description:   meta.description,
          thumbnail_url: meta.thumbnailUrl,
          visibility,
          synced_at:     new Date().toISOString(),
        }, { onConflict: 'owner_id,youtube_id' })
        .select()
        .single()

      if (plErr) throw plErr

      // ── Step 4: Fetch all videos ────────────────────────
      const videos = await fetchAllPlaylistItems(meta.id)

      // ── Step 5: Upsert songs (delete old + insert fresh) ─
      // Delete existing songs so positions stay clean on re-import
      await supabase.from('songs').delete().eq('playlist_id', playlist.id)

      if (videos.length > 0) {
        const songRows = videos.map(v => ({
          playlist_id:      playlist.id,
          youtube_video_id: v.videoId,
          title:            v.title,
          channel_name:     v.channelName,
          thumbnail_url:    v.thumbnailUrl,
          duration_seconds: v.durationSeconds,
          position:         v.position,
        }))

        // Insert in batches of 500 to stay within Supabase request limits
        for (let i = 0; i < songRows.length; i += 500) {
          const { error: songErr } = await supabase
            .from('songs')
            .insert(songRows.slice(i, i + 500))
          if (songErr) throw songErr
        }
      }

      // ── Step 6: Update song_count ───────────────────────
      const { error: countErr } = await supabase
        .from('playlists')
        .update({
          song_count: videos.length,
          synced_at:  new Date().toISOString(),
        })
        .eq('id', playlist.id)

      if (countErr) throw countErr

      // Log sync
      await supabase.from('playlist_sync_logs').insert({
        playlist_id:   playlist.id,
        status:        'success',
        songs_added:   videos.length,
        songs_removed: 0,
      })

      return { playlist, songCount: videos.length }
    },

    onSuccess: (_data, variables) => {
      qc.invalidateQueries({ queryKey: ['playlists', variables.ownerId] })
    },
  })
}

/**
 * useSyncPlaylist
 * ───────────────
 * Mutation: sync an existing playlist with YouTube (detect new/removed songs).
 */
export function useSyncPlaylist() {
  const qc = useQueryClient()

  return useMutation({
    mutationFn: async ({ playlistId, youtubeId, ownerId }) => {
      // Log sync start
      await supabase.from('playlist_sync_logs').insert({
        playlist_id: playlistId,
        status: 'in_progress',
        songs_added: 0,
        songs_removed: 0,
      })

      // Fetch fresh video list from YouTube
      const freshVideos = await fetchAllPlaylistItems(youtubeId)

      // Get current songs from DB
      const { data: currentSongs, error: fetchErr } = await supabase
        .from('songs')
        .select('youtube_video_id, id')
        .eq('playlist_id', playlistId)

      if (fetchErr) throw fetchErr

      const currentIds = new Set(currentSongs.map(s => s.youtube_video_id))
      const freshIds   = new Set(freshVideos.map(v => v.videoId))

      // New songs not in DB
      const toAdd = freshVideos.filter(v => !currentIds.has(v.videoId))
      // Songs removed from YouTube
      const toRemove = currentSongs.filter(s => !freshIds.has(s.youtube_video_id))

      // Remove stale songs
      if (toRemove.length > 0) {
        await supabase
          .from('songs')
          .delete()
          .in('id', toRemove.map(s => s.id))
      }

      // Insert new songs
      if (toAdd.length > 0) {
        const newRows = toAdd.map(v => ({
          playlist_id:      playlistId,
          youtube_video_id: v.videoId,
          title:            v.title,
          channel_name:     v.channelName,
          thumbnail_url:    v.thumbnailUrl,
          duration_seconds: v.durationSeconds,
          position:         v.position,
        }))
        await supabase.from('songs').insert(newRows)
      }

      // Update positions for all songs to match YouTube order
      for (const v of freshVideos) {
        await supabase
          .from('songs')
          .update({ position: v.position })
          .eq('playlist_id', playlistId)
          .eq('youtube_video_id', v.videoId)
      }

      // Update playlist metadata
      await supabase
        .from('playlists')
        .update({
          song_count: freshVideos.length,
          synced_at:  new Date().toISOString(),
        })
        .eq('id', playlistId)

      // Log success
      await supabase.from('playlist_sync_logs').insert({
        playlist_id:   playlistId,
        status:        'success',
        songs_added:   toAdd.length,
        songs_removed: toRemove.length,
      })

      return {
        added:   toAdd.length,
        removed: toRemove.length,
        total:   freshVideos.length,
      }
    },

    onSuccess: (_data, variables) => {
      qc.invalidateQueries({ queryKey: ['playlist', variables.playlistId] })
      qc.invalidateQueries({ queryKey: ['playlists', variables.ownerId] })
    },
  })
}

/**
 * useInvitedPlaylists
 * ───────────────────
 * Fetches all playlists the current user has been *invited to and accepted*.
 * Joins through playlist_invites → playlists → profiles (owner).
 * Used on the Dashboard "Shared with me" section.
 *
 * @param {string} userId — the logged-in user's UUID
 */
export function useInvitedPlaylists(userId) {
  return useQuery({
    queryKey: ['invited-playlists', userId],
    queryFn: async () => {
      if (!userId) return []
      const { data, error } = await supabase
        .from('playlist_invites')
        .select(`
          playlist:playlists (
            id,
            title,
            thumbnail_url,
            song_count,
            visibility,
            updated_at,
            synced_at,
            owner:profiles!playlists_owner_id_fkey (
              id,
              username,
              display_name,
              avatar_url
            )
          )
        `)
        .eq('invitee_id', userId)
        .eq('status', 'accepted')

      if (error) throw error
      // unwrap the join — filter out any nulls from deleted playlists
      return (data ?? []).map(row => row.playlist).filter(Boolean)
    },
    enabled: !!userId,
  })
}

/**
 * useInvitedPlaylistsByOwner
 * ──────────────────────────
 * Fetches invite-only playlists owned by `ownerId` that the current
 * user (`viewerId`) has accepted an invite to.
 * Used on PublicProfilePage to show the "Shared with you" section.
 *
 * @param {string} ownerId  — profile being viewed
 * @param {string} viewerId — logged-in user
 */
export function useInvitedPlaylistsByOwner(ownerId, viewerId) {
  return useQuery({
    queryKey: ['invited-playlists-by-owner', ownerId, viewerId],
    queryFn: async () => {
      if (!ownerId || !viewerId || ownerId === viewerId) return []
      const { data, error } = await supabase
        .from('playlist_invites')
        .select(`
          playlist:playlists (
            id,
            title,
            thumbnail_url,
            song_count,
            visibility,
            updated_at,
            synced_at
          )
        `)
        .eq('invitee_id', viewerId)
        .eq('status', 'accepted')

      if (error) throw error

      // Keep only playlists owned by the profile being viewed
      // We need to cross-check ownership — fetch owner IDs for matching playlist IDs
      const playlists = (data ?? []).map(r => r.playlist).filter(Boolean)
      if (playlists.length === 0) return []

      const ids = playlists.map(p => p.id)
      const { data: owned, error: ownErr } = await supabase
        .from('playlists')
        .select('id')
        .eq('owner_id', ownerId)
        .in('id', ids)

      if (ownErr) throw ownErr
      const ownedSet = new Set((owned ?? []).map(p => p.id))
      return playlists.filter(p => ownedSet.has(p.id))
    },
    enabled: !!ownerId && !!viewerId && ownerId !== viewerId,
  })
}

/**
 * useUpdatePlaylist
 * ─────────────────
 * Mutation: update playlist title, description, or visibility.
 */
export function useUpdatePlaylist() {
  const qc = useQueryClient()

  return useMutation({
    mutationFn: async ({ playlistId, updates }) => {
      const { data, error } = await supabase
        .from('playlists')
        .update(updates)
        .eq('id', playlistId)
        .select()
        .single()

      if (error) throw error
      return data
    },
    onSuccess: (data) => {
      qc.invalidateQueries({ queryKey: ['playlist', data.id] })
      qc.invalidateQueries({ queryKey: ['playlists', data.owner_id] })
    },
  })
}

/**
 * useDeletePlaylist
 * ─────────────────
 * Mutation: delete a playlist and all its songs (cascade via FK).
 */
export function useDeletePlaylist() {
  const qc = useQueryClient()

  return useMutation({
    mutationFn: async ({ playlistId, ownerId }) => {
      const { error } = await supabase
        .from('playlists')
        .delete()
        .eq('id', playlistId)

      if (error) throw error
      return { playlistId, ownerId }
    },
    onSuccess: (_data, variables) => {
      qc.invalidateQueries({ queryKey: ['playlists', variables.ownerId] })
    },
  })
}
