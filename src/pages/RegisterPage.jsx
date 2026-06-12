import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Mail, User, ArrowRight, AlertCircle, CheckCircle2 } from 'lucide-react'
import { useAuth } from '@/context/AuthContext.jsx'
import { supabase } from '@/lib/supabase.js'
import Input from '@/components/ui/Input.jsx'
import Button from '@/components/ui/Button.jsx'

/**
 * RegisterPage  /register
 * Flow:
 *   Step 1: Enter email + desired username  → sends Email OTP
 *   Step 2: Enter the 6-digit code          → verifies, profile auto-created by DB trigger
 *
 * Username is reserved during OTP step via a lightweight availability check.
 * The actual profile row is created by the handle_new_user() Supabase trigger.
 */
export default function RegisterPage() {
  const { sendEmailOtp, verifyEmailOtp, signInWithGoogle, updateProfile } = useAuth()
  const navigate = useNavigate()

  const [step, setStep]             = useState('form')  // 'form' | 'otp'
  const [email, setEmail]           = useState('')
  const [username, setUsername]     = useState('')
  const [otp, setOtp]               = useState('')
  const [loading, setLoading]       = useState(false)
  const [error, setError]           = useState('')
  const [usernameOk, setUsernameOk] = useState(null)   // null | true | false
  const [checkingName, setCheckingName] = useState(false)

  // ── Username availability check (debounced via onBlur) ─
  const checkUsername = async (value) => {
    const clean = value.toLowerCase().replace(/[^a-z0-9_]/g, '')
    if (clean.length < 3) { setUsernameOk(null); return }
    setCheckingName(true)
    const { data } = await supabase
      .from('profiles')
      .select('username')
      .eq('username', clean)
      .maybeSingle()
    setUsernameOk(!data)
    setCheckingName(false)
  }

  const handleUsernameChange = (e) => {
    const val = e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, '')
    setUsername(val)
    setUsernameOk(null)
  }

  // ── Google sign-up ──────────────────────────────────────
  const handleGoogle = async () => {
    setError('')
    setLoading(true)
    try {
      await signInWithGoogle()
    } catch (err) {
      setError(err.message || 'Google sign-up failed.')
      setLoading(false)
    }
  }

  // ── Step 1: send OTP ────────────────────────────────────
  const handleSendOtp = async (e) => {
    e.preventDefault()
    if (!email.trim() || !username.trim()) return
    if (usernameOk === false) { setError('That username is already taken.'); return }
    setError('')
    setLoading(true)
    try {
      await sendEmailOtp(email.trim())
      setStep('otp')
    } catch (err) {
      setError(err.message || 'Could not send code. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  // ── Step 2: verify OTP then patch username ──────────────
  const handleVerifyOtp = async (e) => {
    e.preventDefault()
    if (otp.length < 6) return
    setError('')
    setLoading(true)
    try {
      await verifyEmailOtp(email.trim(), otp.trim())
      // The DB trigger created a profile with an auto-generated username.
      // Now we overwrite it with the user's chosen username.
      try {
        await updateProfile({
          username: username.trim(),
          display_name: username.trim(),
        })
      } catch {
        // Non-fatal: username might conflict if someone grabbed it mid-flow.
        // The user can change it in settings.
      }
      navigate('/dashboard', { replace: true })
    } catch (err) {
      setError(err.message || 'Invalid or expired code. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  const usernameStatus = () => {
    if (checkingName) return <span style={{ color: 'var(--color-text-muted)', fontSize: '0.75rem' }}>Checking…</span>
    if (usernameOk === true) return <span style={{ color: 'var(--color-success)', fontSize: '0.75rem', display: 'flex', alignItems: 'center', gap: 4 }}><CheckCircle2 size={13} /> Available</span>
    if (usernameOk === false) return <span style={{ color: 'var(--color-danger)', fontSize: '0.75rem' }}>Already taken</span>
    return null
  }

  return (
    <div>
      <h1 style={{ fontSize: '1.4rem', fontWeight: 700, letterSpacing: '-0.02em', marginBottom: '6px', color: 'var(--color-text-primary)' }}>
        Create your profile
      </h1>
      <p style={{ fontSize: '0.875rem', color: 'var(--color-text-muted)', marginBottom: '28px' }}>
        Your music. One shareable link.
      </p>

      {error && (
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: '10px', padding: '12px 14px', background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.3)', borderRadius: 'var(--radius-md)', marginBottom: '20px' }}>
          <AlertCircle size={15} color="var(--color-danger)" style={{ flexShrink: 0, marginTop: 1 }} />
          <p style={{ fontSize: '0.8rem', color: '#FCA5A5', lineHeight: 1.5 }}>{error}</p>
        </div>
      )}

      {step === 'form' ? (
        <>
          <button
            onClick={handleGoogle}
            disabled={loading}
            style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '10px', width: '100%', padding: '11px', background: 'var(--color-bg-elevated)', border: '1px solid var(--color-border-strong)', borderRadius: 'var(--radius-md)', color: 'var(--color-text-primary)', fontSize: '0.875rem', fontWeight: 500, cursor: loading ? 'not-allowed' : 'pointer', opacity: loading ? 0.6 : 1, transition: 'background var(--transition-fast)', fontFamily: 'var(--font-sans)' }}
            onMouseEnter={e => { if (!loading) e.currentTarget.style.background = 'var(--color-bg-hover)' }}
            onMouseLeave={e => { e.currentTarget.style.background = 'var(--color-bg-elevated)' }}
          >
            <svg width="18" height="18" viewBox="0 0 24 24">
              <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
              <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
              <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/>
              <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
            </svg>
            Continue with Google
          </button>

          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', margin: '20px 0' }}>
            <div style={{ flex: 1, height: 1, background: 'var(--color-border)' }} />
            <span style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)' }}>or</span>
            <div style={{ flex: 1, height: 1, background: 'var(--color-border)' }} />
          </div>

          <form onSubmit={handleSendOtp} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <Input label="Email address" type="email" placeholder="you@example.com" icon={Mail}
              value={email} onChange={e => setEmail(e.target.value)} required disabled={loading} />

            <div>
              <Input label="Username" type="text" placeholder="yourname" icon={User}
                value={username}
                onChange={handleUsernameChange}
                onBlur={() => checkUsername(username)}
                required disabled={loading}
                error={usernameOk === false ? 'Already taken' : ''}
              />
              <div style={{ marginTop: 6, paddingLeft: 2 }}>{usernameStatus()}</div>
              <p style={{ fontSize: '0.73rem', color: 'var(--color-text-muted)', marginTop: 4 }}>
                tunelink.app/u/<span style={{ color: 'var(--color-accent-light)' }}>{username || 'yourname'}</span>
              </p>
            </div>

            <Button type="submit" fullWidth disabled={loading || !email.trim() || !username.trim() || usernameOk === false}>
              {loading ? 'Sending code…' : <><span>Create account</span> <ArrowRight size={15} /></>}
            </Button>
          </form>
        </>
      ) : (
        <form onSubmit={handleVerifyOtp} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <div style={{ padding: '12px 14px', background: 'var(--color-bg-elevated)', border: '1px solid var(--color-border)', borderRadius: 'var(--radius-md)' }}>
            <p style={{ fontSize: '0.825rem', color: 'var(--color-text-secondary)', lineHeight: 1.6 }}>
              Code sent to <strong style={{ color: 'var(--color-text-primary)' }}>{email}</strong>
            </p>
          </div>
          <Input label="Verification code" type="text" inputMode="numeric" placeholder="123456" maxLength={6}
            value={otp} onChange={e => setOtp(e.target.value.replace(/\D/g, ''))} disabled={loading} />
          <Button type="submit" fullWidth disabled={loading || otp.length < 6}>
            {loading ? 'Verifying…' : 'Activate account'}
          </Button>
          <button type="button" onClick={() => { setStep('form'); setOtp(''); setError('') }}
            style={{ background: 'none', border: 'none', color: 'var(--color-text-muted)', fontSize: '0.8rem', cursor: 'pointer', fontFamily: 'var(--font-sans)' }}>
            ← Back
          </button>
        </form>
      )}

      <p style={{ marginTop: '24px', textAlign: 'center', fontSize: '0.8rem', color: 'var(--color-text-muted)' }}>
        Already have an account?{' '}
        <Link to="/login" style={{ color: 'var(--color-accent-light)', fontWeight: 500 }}>Sign in</Link>
      </p>
    </div>
  )
}
