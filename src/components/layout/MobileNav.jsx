import { useState } from 'react'
import { NavLink, useNavigate } from 'react-router-dom'
import { LayoutDashboard, User, Mail, Bell, Plus } from 'lucide-react'
import { useAuth } from '@/context/AuthContext.jsx'
import { useIncomingInvites } from '@/hooks/useInvites.js'
import { useUnreadCount } from '@/hooks/useNotifications.js'
import ImportModal from '@/components/shared/ImportModal.jsx'

/**
 * MobileNav — bottom tab bar, only visible on mobile via CSS
 */
export default function MobileNav() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const [importOpen, setImportOpen] = useState(false)

  const { data: incoming = [] } = useIncomingInvites(user?.id)
  const pendingCount = incoming.filter(i => i.status === 'pending').length
  const { data: unreadNotifs = 0 } = useUnreadCount(user?.id)

  const handleImportSuccess = (playlist) => {
    setImportOpen(false)
    navigate(`/playlist/${playlist.id}`)
  }

  return (
    <>
      <nav className="mobile-nav">
        <NavLink to="/dashboard" title="Home">
          <LayoutDashboard />
          <span>Home</span>
        </NavLink>

        <NavLink to="/notifications" title="Notifications">
          <Bell />
          <span>Alerts</span>
          {unreadNotifs > 0 && (
            <span className="nav-badge">{unreadNotifs > 99 ? '99+' : unreadNotifs}</span>
          )}
        </NavLink>

        {/* Center import button */}
        <button
          onClick={() => setImportOpen(true)}
          title="Import Playlist"
          style={{
            flex: 1,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 3,
            background: 'transparent',
            border: 'none',
            cursor: 'pointer',
            fontFamily: 'var(--font-sans)',
            padding: 0,
          }}
        >
          <div style={{
            width: 40,
            height: 40,
            borderRadius: 'var(--radius-full)',
            background: 'var(--color-accent)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            marginBottom: 2,
            boxShadow: '0 0 16px rgba(124,58,237,0.45)',
          }}>
            <Plus size={20} color="white" />
          </div>
        </button>

        <NavLink to="/invitations" title="Invitations">
          <Mail />
          <span>Invites</span>
          {pendingCount > 0 && (
            <span className="nav-badge">{pendingCount}</span>
          )}
        </NavLink>

        <NavLink to="/profile" title="Profile">
          <User />
          <span>Profile</span>
        </NavLink>
      </nav>

      <ImportModal
        isOpen={importOpen}
        onClose={() => setImportOpen(false)}
        onSuccess={handleImportSuccess}
      />
    </>
  )
}
