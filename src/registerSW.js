/**
 * registerSW.js
 * ─────────────
 * Service worker setup.
 *
 * - PRODUCTION: register /sw.js for offline support & asset caching.
 *
 * - DEVELOPMENT: do NOT register a service worker, and actively clean up
 *   any service worker (+ caches) that may have been registered by a
 *   previous build/session.
 *
 *   Why this matters: Vite's dev server re-optimizes dependencies on every
 *   restart, giving files like react.js / react-dom_client.js / 
 *   @tanstack_react-query.js a brand-new "?v=<hash>" each time. If a
 *   service worker from an earlier session is still active and intercepting
 *   fetches, the page can end up loading a stale cached copy of one of
 *   these dependency chunks alongside the fresh ones served by the new dev
 *   server — i.e. two different copies of React in the module graph.
 *   That's what produces errors like:
 *
 *     "Cannot read properties of null (reading 'useContext')"
 *     "Invalid hook call. Hooks can only be called inside the body of a
 *      function component."
 *
 *   Unregistering the service worker (what was previously a manual
 *   workaround) fixes it because the dev server is then hit directly
 *   with no stale cache in between. This module makes that automatic.
 */
export function setupServiceWorker() {
  if (!('serviceWorker' in navigator)) return

  if (import.meta.env.PROD) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('/sw.js').catch(() => {})
    })
    return
  }

  // ── Development: self-heal any leftover SW from a previous session ──
  navigator.serviceWorker
    .getRegistrations()
    .then((registrations) => {
      registrations.forEach((registration) => registration.unregister())
    })
    .catch(() => {})

  if ('caches' in window) {
    caches
      .keys()
      .then((keys) => Promise.all(keys.map((key) => caches.delete(key))))
      .catch(() => {})
  }
}
