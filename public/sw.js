const CACHE_VERSION = 'v3'
const CACHE_NAME = `tunelink-${CACHE_VERSION}`
const STATIC_ASSETS = ['/', '/index.html']

// ── Install ───────────────────────────────────────────────────────────────
self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(STATIC_ASSETS))
  )
  // Take over immediately — don't wait for old SW clients to close
  self.skipWaiting()
})

// ── Activate ──────────────────────────────────────────────────────────────
self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((k) => k.startsWith('tunelink-') && k !== CACHE_NAME)
          .map((k) => {
            console.log('[SW] Deleting old cache:', k)
            return caches.delete(k)
          })
      )
    ).then(() => {
      // Take control of all open tabs immediately
      return self.clients.claim()
    })
  )
})

// ── Fetch ─────────────────────────────────────────────────────────────────
self.addEventListener('fetch', (e) => {
  const { request } = e
  const url = new URL(request.url)

  // Skip non-http(s) schemes (chrome-extension, data, blob, etc.)
  if (!url.protocol.startsWith('http')) return

  // Skip ALL Vite dev server internals — never cache these
  if (
    url.pathname.startsWith('/@') ||           // /@react-refresh, /@vite, /@fs
    url.pathname.startsWith('/node_modules') || // Vite bare module serving
    url.search.includes('v=') ||               // Vite cache-busted chunks
    url.search.includes('t=')                  // Vite HMR timestamps
  ) return

  // Skip non-GET
  if (request.method !== 'GET') return

  // Skip cross-origin API/media
  if (url.hostname.includes('supabase.co')) return
  if (url.hostname.includes('youtube.com') || url.hostname.includes('ytimg.com')) return
  if (url.hostname.includes('googleapis.com')) return

  // Navigation: network-first, SPA fallback to index.html
  if (request.mode === 'navigate') {
    e.respondWith(
      fetch(request)
        .then((res) => {
          const clone = res.clone()
          caches.open(CACHE_NAME).then((c) => c.put(request, clone))
          return res
        })
        .catch(() => caches.match('/index.html'))
    )
    return
  }

  // Static assets with content-hash filenames: cache-first
  // (Vite hashes filenames like main-Bx3kD9.js so stale is never an issue)
  if (url.pathname.match(/\.(js|css|woff2?|ttf|png|svg|ico|webp|jpg|jpeg)$/)) {
    e.respondWith(
      caches.match(request).then(
        (cached) =>
          cached ||
          fetch(request).then((res) => {
            const clone = res.clone()
            caches.open(CACHE_NAME).then((c) => c.put(request, clone))
            return res
          })
      )
    )
    return
  }

  // Default: network with cache fallback
  e.respondWith(fetch(request).catch(() => caches.match(request)))
})