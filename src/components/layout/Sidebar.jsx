import { useState } from 'react'
import { NavLink, Link, useNavigate } from 'react-router-dom'
import { Music2, LayoutDashboard, User, Mail, Settings, Plus, LogOut, Bell } from 'lucide-react'
import { useAuth } from '@/context/AuthContext.jsx'
import { useIncomingInvites } from '@/hooks/useInvites.js'
import { useUnreadCount } from '@/hooks/useNotifications.js'
import ImportModal from '@/components/shared/ImportModal.jsx'

/**
 * Sidebar
 * Left-side navigation for AppLayout.
 * Import modal wired here so it's accessible from any page.
 */
const NAV_ITEMS = [
  { to: '/dashboard',      icon: LayoutDashboard, label: 'Home'          },
  { to: '/invitations',    icon: Mail,            label: 'Invitations'   },
  { to: '/notifications',  icon: Bell,            label: 'Notifications' },
  { to: '/profile',        icon: User,            label: 'My Profile'    },
  { to: '/settings',       icon: Settings,        label: 'Settings'      },
]

const navLinkStyle = ({ isActive }) => ({
  display: 'flex', alignItems: 'center', gap: '12px',
  padding: '10px 12px', borderRadius: 'var(--radius-md)',
  fontSize: '0.875rem', fontWeight: isActive ? 500 : 400,
  color: isActive ? 'var(--color-text-primary)' : 'var(--color-text-secondary)',
  background: isActive ? 'var(--color-bg-elevated)' : 'transparent',
  transition: 'all var(--transition-fast)', textDecoration: 'none', width: '100%',
})

export default function Sidebar() {
  const { profile, user, signOut } = useAuth()
  const navigate = useNavigate()
  const [importOpen, setImportOpen] = useState(false)

  const { data: incoming = [] } = useIncomingInvites(user?.id)
  const pendingCount  = incoming.filter(i => i.status === 'pending').length
  const { data: unreadNotifs = 0 } = useUnreadCount(user?.id)

  const handleSignOut = async () => {
    await signOut()
    navigate('/', { replace: true })
  }

  const handleImportSuccess = (playlist) => {
    setImportOpen(false)
    navigate(`/playlist/${playlist.id}`)
  }

  return (
    <>
      <aside className="app-sidebar" style={{ width: 'var(--sidebar-width)', height: '100%', background: 'var(--color-bg-surface)', borderRight: '1px solid var(--color-border)', display: 'flex', flexDirection: 'column', padding: '20px 16px', flexShrink: 0 }}>
        {/* Logo */}
        <Link to="/dashboard" style={{ display: 'flex', alignItems: 'center', gap: '10px', color: 'var(--color-text-primary)', marginBottom: '28px', padding: '0 4px' }}>
          <div style={{ width: 32, height: 32, background: 'var(--color-accent)', borderRadius: 'var(--radius-md)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
            <Music2 size={16} color="white" />
          </div>
          <span style={{ fontSize: '1.05rem', fontWeight: 700, letterSpacing: '-0.02em' }}>TuneLink</span>
        </Link>

        {/* Import button */}
        <button
          onClick={() => setImportOpen(true)}
          style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', width: '100%', padding: '10px', marginBottom: '24px', background: 'var(--color-accent)', color: 'white', border: 'none', borderRadius: 'var(--radius-md)', fontSize: '0.875rem', fontWeight: 500, cursor: 'pointer', transition: 'background var(--transition-fast), box-shadow var(--transition-fast)', fontFamily: 'var(--font-sans)' }}
          onMouseEnter={e => { e.currentTarget.style.background = 'var(--color-accent-hover)'; e.currentTarget.style.boxShadow = 'var(--shadow-accent)' }}
          onMouseLeave={e => { e.currentTarget.style.background = 'var(--color-accent)'; e.currentTarget.style.boxShadow = 'none' }}
        >
          <Plus size={15} /> Import Playlist
        </button>

        {/* Nav */}
        <nav style={{ display: 'flex', flexDirection: 'column', gap: '2px', flex: 1 }}>
          <p style={{ fontSize: '0.7rem', fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: 'var(--color-text-muted)', padding: '0 12px', marginBottom: '6px' }}>Menu</p>
          {NAV_ITEMS.map(({ to, icon: Icon, label }) => (
            <NavLink key={to} to={to} style={navLinkStyle}
              onMouseEnter={e => { if (!e.currentTarget.getAttribute('aria-current')) { e.currentTarget.style.background = 'var(--color-bg-hover)'; e.currentTarget.style.color = 'var(--color-text-primary)' } }}
              onMouseLeave={e => { if (!e.currentTarget.getAttribute('aria-current')) { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.color = 'var(--color-text-secondary)' } }}
            >
              <Icon size={17} />
              {label}
              {to === '/invitations' && pendingCount > 0 && (
                <span style={{ marginLeft: 'auto', background: 'var(--color-accent)', color: 'white', borderRadius: 'var(--radius-full)', fontSize: '0.65rem', fontWeight: 700, minWidth: 17, height: 17, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '0 4px' }}>
                  {pendingCount}
                </span>
              )}
              {to === '/notifications' && unreadNotifs > 0 && (
                <span style={{ marginLeft: 'auto', background: 'var(--color-accent)', color: 'white', borderRadius: 'var(--radius-full)', fontSize: '0.65rem', fontWeight: 700, minWidth: 17, height: 17, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '0 4px' }}>
                  {unreadNotifs > 99 ? '99+' : unreadNotifs}
                </span>
              )}
            </NavLink>
          ))}
        </nav>

        {/* User */}
        <div style={{ borderTop: '1px solid var(--color-border)', paddingTop: '16px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
          <Link to="/profile" style={{ display: 'flex', alignItems: 'center', gap: '10px', padding: '8px 12px', borderRadius: 'var(--radius-md)', cursor: 'pointer', transition: 'background var(--transition-fast)', textDecoration: 'none' }}
            onMouseEnter={e => (e.currentTarget.style.background = 'var(--color-bg-hover)')}
            onMouseLeave={e => (e.currentTarget.style.background = 'transparent')}
          >
            <div style={{ width: 32, height: 32, borderRadius: 'var(--radius-full)', background: 'var(--color-accent-dim)', border: '1px solid var(--color-accent)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, overflow: 'hidden' }}>
              {profile?.avatar_url
                ? <img src={profile.avatar_url} alt={profile.display_name} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                : <User size={14} color="var(--color-accent-light)" />
              }
            </div>
            <div style={{ minWidth: 0 }}>
              <p style={{ fontSize: '0.8rem', fontWeight: 500, color: 'var(--color-text-primary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {profile?.display_name || profile?.username || 'Your Name'}
              </p>
              <p style={{ fontSize: '0.7rem', color: 'var(--color-text-muted)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                @{profile?.username || 'username'}
              </p>
            </div>
          </Link>

          <button onClick={handleSignOut}
            style={{ display: 'flex', alignItems: 'center', gap: '10px', width: '100%', padding: '8px 12px', background: 'transparent', border: 'none', borderRadius: 'var(--radius-md)', fontSize: '0.8rem', color: 'var(--color-text-muted)', cursor: 'pointer', transition: 'background var(--transition-fast), color var(--transition-fast)', textAlign: 'left', fontFamily: 'var(--font-sans)' }}
            onMouseEnter={e => { e.currentTarget.style.background = 'rgba(239, 68, 68, 0.1)'; e.currentTarget.style.color = '#EF4444' }}
            onMouseLeave={e => { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.color = 'var(--color-text-muted)' }}
          >
            <LogOut size={15} /> Sign out
          </button>
        </div>
      </aside>

      {/* Global import modal — accessible from sidebar on any page */}
      <ImportModal
        isOpen={importOpen}
        onClose={() => setImportOpen(false)}
        onSuccess={handleImportSuccess}
      />
    </>
  )
}
