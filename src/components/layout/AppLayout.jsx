import { Outlet } from 'react-router-dom'
import Sidebar from './Sidebar.jsx'
import PlayerBar from './PlayerBar.jsx'
import MobileNav from './MobileNav.jsx'
import VideoPanel from './VideoPanel.jsx'
import { PlayerProvider } from '@/context/PlayerContext.jsx'
import { usePlayer } from '@/context/PlayerContext.jsx'

/**
 * AppLayout
 * ─────────
 * Authenticated shell: Sidebar + Main + PlayerBar
 *
 * YT player architecture (CSS positioning, no DOM moves):
 *
 *   #yt-player-wrap  — a fixed div that always exists.
 *     • Default: 1×1px, off-screen, z-index:-1, opacity:0
 *     • Video open: VideoPanel repositions it (via CSS) to sit exactly
 *       inside the panel shell using getBoundingClientRect().
 *
 *   PlayerContext.iframeContainerRef points to the inner div inside
 *   #yt-player-wrap. YT.Player replaces that div with an <iframe>.
 *   The wrapper is always in DOM — only its CSS position changes.
 */
function AppLayoutInner() {
  const { iframeContainerRef } = usePlayer()

  return (
    <div style={{
      display: 'flex',
      height: '100dvh',
      background: 'var(--color-bg-base)',
      overflow: 'hidden',
    }}>
      {/* Sidebar — hidden on mobile via CSS */}
      <div className="app-sidebar">
        <Sidebar />
      </div>

      {/* Main column */}
      <div style={{
        display: 'flex', flexDirection: 'column',
        flex: 1, minWidth: 0, overflow: 'hidden',
      }}>
        <main className="app-main-content" style={{
          flex: 1, overflowY: 'auto', overflowX: 'hidden', padding: '32px',
        }}>
          <Outlet />
        </main>

        <PlayerBar />
      </div>

      {/* Video panel shell (CSS-positioned, no DOM moves) */}
      <VideoPanel />

      {/* Mobile bottom nav */}
      <MobileNav />

      {/*
        YT player wrapper — permanently in DOM, never unmounted.
        VideoPanel repositions this via inline CSS when video is open.
        Default: hidden off-screen (1×1px).
      */}
      <div
        id="yt-player-wrap"
        aria-hidden="true"
        style={{
          position: 'fixed',
          width: 1, height: 1,
          bottom: -10, right: -10,
          overflow: 'hidden',
          pointerEvents: 'none',
          zIndex: -1,
          opacity: 0,
        }}
      >
        {/* iframeContainerRef — YT.Player replaces this div with <iframe> */}
        <div
          ref={iframeContainerRef}
          style={{ width: '100%', height: '100%' }}
        />
      </div>
    </div>
  )
}

export default function AppLayout() {
  return (
    <PlayerProvider>
      <AppLayoutInner />
    </PlayerProvider>
  )
}
