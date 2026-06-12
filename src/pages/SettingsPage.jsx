import { useState, useEffect } from 'react'
import { User, Bell, Shield, LogOut, Trash2, Check, AlertCircle } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '@/context/AuthContext.jsx'
import Card from '@/components/ui/Card.jsx'
import Button from '@/components/ui/Button.jsx'
import Input from '@/components/ui/Input.jsx'

/**
 * SettingsPage  /settings
 * Wires form submissions to Supabase via AuthContext.updateProfile.
 */
export default function SettingsPage() {
  const { profile, updateProfile, signOut } = useAuth()
  const navigate = useNavigate()

  const [form, setForm]           = useState({ display_name: '', username: '', bio: '' })
  const [saving, setSaving]       = useState(false)
  const [saveMsg, setSaveMsg]     = useState('')   // '' | 'ok' | error string
  const [confirmDelete, setConfirmDelete] = useState(false)

  // Populate form from profile when it loads
  useEffect(() => {
    if (profile) {
      setForm({
        display_name: profile.display_name || '',
        username:     profile.username     || '',
        bio:          profile.bio          || '',
      })
    }
  }, [profile])

  const set = field => e => setForm(f => ({ ...f, [field]: e.target.value }))

  const handleSaveProfile = async (e) => {
    e.preventDefault()
    setSaving(true)
    setSaveMsg('')
    try {
      await updateProfile({
        display_name: form.display_name.trim(),
        username:     form.username.trim().toLowerCase(),
        bio:          form.bio.trim(),
      })
      setSaveMsg('ok')
      setTimeout(() => setSaveMsg(''), 3000)
    } catch (err) {
      setSaveMsg(err.message || 'Could not save changes.')
    } finally {
      setSaving(false)
    }
  }

  const handleSignOut = async () => {
    await signOut()
    navigate('/', { replace: true })
  }

  const handleDeleteAccount = async () => {
    if (!confirmDelete) { setConfirmDelete(true); return }
    // Full account deletion requires a Supabase Edge Function or admin API.
    // Placeholder — will be wired when Edge Functions are added (post-Milestone 6).
    alert('Account deletion via Edge Function — added in a future update.')
    setConfirmDelete(false)
  }

  return (
    <div style={{ maxWidth: 680, margin: '0 auto' }}>
      <div style={{ marginBottom: '32px' }}>
        <h1 style={{ fontSize: '1.8rem', fontWeight: 700, letterSpacing: '-0.02em', color: 'var(--color-text-primary)', marginBottom: '6px' }}>Settings</h1>
        <p style={{ fontSize: '0.9rem', color: 'var(--color-text-secondary)' }}>Manage your account and preferences</p>
      </div>

      {/* Profile section */}
      <SettingsSection icon={User} title="Profile">
        <form onSubmit={handleSaveProfile} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <Input label="Display name" placeholder="Your Name" value={form.display_name} onChange={set('display_name')} disabled={saving} />
          <Input label="Username" placeholder="yourname" value={form.username} onChange={e => setForm(f => ({ ...f, username: e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, '') }))} disabled={saving} />
          <div>
            <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 500, color: 'var(--color-text-secondary)', marginBottom: '6px' }}>Bio</label>
            <textarea placeholder="Tell people about your music taste…" maxLength={200} rows={3} value={form.bio} onChange={set('bio')} disabled={saving}
              style={{ width: '100%', padding: '11px 12px', background: 'var(--color-bg-elevated)', border: '1px solid var(--color-border-strong)', borderRadius: 'var(--radius-md)', color: 'var(--color-text-primary)', fontSize: '0.875rem', fontFamily: 'var(--font-sans)', outline: 'none', resize: 'vertical', minHeight: 80, transition: 'border-color var(--transition-fast)' }}
              onFocus={e => (e.target.style.borderColor = 'var(--color-accent)')}
              onBlur={e => (e.target.style.borderColor = 'var(--color-border-strong)')}
            />
          </div>

          {/* Save feedback */}
          {saveMsg === 'ok' && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.8rem', color: 'var(--color-success)' }}>
              <Check size={14} /> Profile saved successfully
            </div>
          )}
          {saveMsg && saveMsg !== 'ok' && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.8rem', color: 'var(--color-danger)' }}>
              <AlertCircle size={14} /> {saveMsg}
            </div>
          )}

          <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
            <Button type="submit" size="sm" disabled={saving}>{saving ? 'Saving…' : <><Check size={13} /> Save changes</>}</Button>
          </div>
        </form>
      </SettingsSection>

      {/* Notifications — preferences stored in Milestone 5+ */}
      <SettingsSection icon={Bell} title="Notifications">
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <ToggleRow label="Playlist invitations" description="Notify me when someone invites me to their playlist" defaultChecked />
          <ToggleRow label="New followers" description="Notify me when someone follows my profile" defaultChecked />
          <ToggleRow label="Sync failures" description="Notify me when a playlist sync fails" defaultChecked />
        </div>
      </SettingsSection>

      {/* Privacy */}
      <SettingsSection icon={Shield} title="Privacy">
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <ToggleRow label="Public profile" description="Allow anyone to view your profile at your public URL" defaultChecked />
          <ToggleRow label="Show music compatibility" description="Let others see your match percentage when viewing your profile" defaultChecked />
        </div>
      </SettingsSection>

      {/* Danger zone */}
      <SettingsSection icon={Trash2} title="Danger zone" danger>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          {/* Sign out */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '16px', flexWrap: 'wrap' }}>
            <div>
              <p style={{ fontSize: '0.875rem', fontWeight: 500, color: 'var(--color-text-primary)', marginBottom: '3px' }}>Sign out</p>
              <p style={{ fontSize: '0.8rem', color: 'var(--color-text-muted)' }}>Sign out of TuneLink on this device.</p>
            </div>
            <Button variant="ghost" size="sm" onClick={handleSignOut}><LogOut size={14} /> Sign out</Button>
          </div>

          <div style={{ height: 1, background: 'var(--color-border)' }} />

          {/* Delete account */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '16px', flexWrap: 'wrap' }}>
            <div>
              <p style={{ fontSize: '0.875rem', fontWeight: 500, color: 'var(--color-danger)', marginBottom: '3px' }}>Delete account</p>
              <p style={{ fontSize: '0.8rem', color: 'var(--color-text-muted)' }}>
                {confirmDelete ? 'Click again to confirm. This cannot be undone.' : 'Permanently delete your account and all data.'}
              </p>
            </div>
            <Button variant="danger" size="sm" onClick={handleDeleteAccount}>
              <Trash2 size={14} /> {confirmDelete ? 'Confirm delete' : 'Delete account'}
            </Button>
          </div>
        </div>
      </SettingsSection>
    </div>
  )
}

function SettingsSection({ icon: Icon, title, children, danger = false }) {
  return (
    <Card padding="24px" style={{ marginBottom: '20px', borderColor: danger ? 'rgba(239, 68, 68, 0.2)' : 'var(--color-border)' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '20px', paddingBottom: '16px', borderBottom: `1px solid ${danger ? 'rgba(239, 68, 68, 0.15)' : 'var(--color-border)'}` }}>
        <Icon size={16} color={danger ? 'var(--color-danger)' : 'var(--color-accent-light)'} />
        <h2 style={{ fontSize: '0.95rem', fontWeight: 600, color: danger ? 'var(--color-danger)' : 'var(--color-text-primary)' }}>{title}</h2>
      </div>
      {children}
    </Card>
  )
}

function ToggleRow({ label, description, defaultChecked = false }) {
  const [checked, setChecked] = useState(defaultChecked)
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '16px' }}>
      <div>
        <p style={{ fontSize: '0.875rem', fontWeight: 500, color: 'var(--color-text-primary)', marginBottom: '3px' }}>{label}</p>
        <p style={{ fontSize: '0.78rem', color: 'var(--color-text-muted)' }}>{description}</p>
      </div>
      <label style={{ position: 'relative', display: 'inline-block', width: 40, height: 22, flexShrink: 0, cursor: 'pointer' }}>
        <input type="checkbox" checked={checked} onChange={e => setChecked(e.target.checked)} style={{ opacity: 0, width: 0, height: 0 }} />
        <span style={{ position: 'absolute', inset: 0, background: checked ? 'var(--color-accent)' : 'var(--color-bg-border)', borderRadius: 'var(--radius-full)', transition: 'background var(--transition-fast)' }} />
        <span style={{ position: 'absolute', left: checked ? 20 : 2, top: 2, width: 18, height: 18, background: 'white', borderRadius: 'var(--radius-full)', transition: 'left var(--transition-fast)', boxShadow: 'var(--shadow-sm)' }} />
      </label>
    </div>
  )
}
