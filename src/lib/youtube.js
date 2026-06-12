/**
 * youtube.js
 * ──────────
 * All YouTube Data API v3 calls in one place.
 * Requires VITE_YOUTUBE_API_KEY in .env.local
 *
 * Used by:
 *   usePlaylists  — import + sync
 *   PlaylistPage  — display song metadata
 */

const API_KEY  = import.meta.env.VITE_YOUTUBE_API_KEY
const BASE_URL = 'https://www.googleapis.com/youtube/v3'

// ── Helpers ───────────────────────────────────────────────

/** Throw a descriptive error from a YouTube API response */
async function ytFetch(path, params) {
  if (!API_KEY) throw new Error('VITE_YOUTUBE_API_KEY is not set in .env.local')

  const url = new URL(`${BASE_URL}${path}`)
  url.searchParams.set('key', API_KEY)
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null) url.searchParams.set(k, v)
  }

  const res = await fetch(url.toString())
  if (!res.ok) {
    const err = await res.json().catch(() => ({}))
    const msg = err?.error?.message || `YouTube API error ${res.status}`
    throw new Error(msg)
  }
  return res.json()
}

/** Convert ISO 8601 duration (PT4M13S) to total seconds */
export function iso8601ToSeconds(duration) {
  if (!duration) return 0
  const m = duration.match(/PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/)
  if (!m) return 0
  const h = parseInt(m[1] || '0', 10)
  const min = parseInt(m[2] || '0', 10)
  const sec = parseInt(m[3] || '0', 10)
  return h * 3600 + min * 60 + sec
}

/** Format seconds as m:ss or h:mm:ss */
export function formatDuration(seconds) {
  if (!seconds) return '0:00'
  const h = Math.floor(seconds / 3600)
  const m = Math.floor((seconds % 3600) / 60)
  const s = seconds % 60
  if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
  return `${m}:${String(s).padStart(2, '0')}`
}

/** Extract playlist ID from a YouTube playlist URL or bare ID */
export function extractPlaylistId(input) {
  const trimmed = input.trim()
  // Already a bare ID (starts with PL, UU, FL, RD, OL, etc.)
  if (/^[A-Za-z0-9_-]{10,}$/.test(trimmed) && !trimmed.includes('.')) {
    return trimmed
  }
  try {
    const url = new URL(trimmed)
    const id = url.searchParams.get('list')
    return id || null
  } catch {
    return null
  }
}

// ── API Functions ─────────────────────────────────────────

/**
 * fetchPlaylistMeta
 * Fetches title, description, thumbnail, and channel for a playlist ID.
 * @returns {{ id, title, description, thumbnailUrl, channelTitle }}
 */
export async function fetchPlaylistMeta(playlistId) {
  const data = await ytFetch('/playlists', {
    part: 'snippet',
    id: playlistId,
    maxResults: 1,
  })

  const item = data.items?.[0]
  if (!item) throw new Error(`Playlist "${playlistId}" not found or is private.`)

  const snippet = item.snippet
  // Prefer high-res thumbnail, fall back to medium then default
  const thumbnailUrl =
    snippet.thumbnails?.maxres?.url ||
    snippet.thumbnails?.high?.url ||
    snippet.thumbnails?.medium?.url ||
    snippet.thumbnails?.default?.url ||
    null

  return {
    id: item.id,
    title: snippet.title,
    description: snippet.description || '',
    thumbnailUrl,
    channelTitle: snippet.channelTitle,
  }
}

/**
 * fetchAllPlaylistItems
 * Paginates through all playlist items, fetching video IDs + basic snippets.
 * Then fetches durations for each video in batches of 50.
 *
 * @param {string} playlistId
 * @returns {Array<{ videoId, title, channelName, thumbnailUrl, durationSeconds, position }>}
 */
export async function fetchAllPlaylistItems(playlistId) {
  const rawItems = []
  let pageToken = undefined

  // Step 1: paginate through playlistItems
  do {
    const data = await ytFetch('/playlistItems', {
      part: 'snippet,contentDetails',
      playlistId,
      maxResults: 50,
      pageToken,
    })

    for (const item of data.items || []) {
      const videoId = item.contentDetails?.videoId || item.snippet?.resourceId?.videoId
      if (!videoId) continue
      // Skip deleted / private videos
      if (item.snippet?.title === 'Deleted video' || item.snippet?.title === 'Private video') continue

      rawItems.push({
        videoId,
        title: item.snippet?.title || 'Unknown',
        channelName: item.snippet?.videoOwnerChannelTitle || item.snippet?.channelTitle || '',
        thumbnailUrl:
          item.snippet?.thumbnails?.medium?.url ||
          item.snippet?.thumbnails?.default?.url ||
          null,
        position: item.snippet?.position ?? rawItems.length,
      })
    }

    pageToken = data.nextPageToken
  } while (pageToken)

  if (rawItems.length === 0) return []

  // Step 2: fetch video durations in batches of 50
  const durationMap = {}
  for (let i = 0; i < rawItems.length; i += 50) {
    const batch = rawItems.slice(i, i + 50)
    const ids = batch.map(v => v.videoId).join(',')
    const data = await ytFetch('/videos', {
      part: 'contentDetails',
      id: ids,
    })
    for (const v of data.items || []) {
      durationMap[v.id] = iso8601ToSeconds(v.contentDetails?.duration)
    }
  }

  // Step 3: merge durations
  return rawItems.map(item => ({
    ...item,
    durationSeconds: durationMap[item.videoId] ?? 0,
  }))
}
