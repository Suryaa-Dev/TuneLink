import { useState } from 'react'
import { Link, useNavigate, useLocation } from 'react-router-dom'
import { Mail, ArrowRight, AlertCircle } from 'lucide-react'
import { useAuth } from '@/context/AuthContext.jsx'
import Input from '@/components/ui/Input.jsx'
import Button from '@/components/ui/Button.jsx'

/**
 * LoginPage  /login
 * Two flows:
 *   1. Google OAuth  — single button, redirect-based
 *   2. Email OTP     — enter email → enter 6-digit code
 *
 * On success, redirects to the page the user originally wanted
 * (preserved in location.state.from) or falls back to /dashboard.
 */
export default function LoginPage() {
  const { signInWithGoogle, sendEmailOtp, verifyEmailOtp } = useAuth()
  const navigate  = useNavigate()
  const location  = useLocation()
  const from      = location.state?.from?.pathname || '/dashboard'

  const [step, setStep]       = useState('email')   // 'email' | 'otp'
  const [email, setEmail]     = useState('')
  const [otp, setOtp]         = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError]     = useState('')

  // ── Google ──────────────────────────────────────────────
  const handleGoogle = async () => {
    setError('')
    setLoading(true)
    try {
      await signInWithGoogle()
      // Page redirects to Google — no further action needed here
    } catch (err) {
      setError(err.message || 'Google sign-in failed. Please try again.')
      setLoading(false)
    }
  }

  // ── Email OTP: step 1 — send code ───────────────────────
  const handleSendOtp = async (e) => {
    e.preventDefault()
    if (!email.trim()) return
    setError('')
    setLoading(true)
    try {
      await sendEmailOtp(email.trim())
      setStep('otp')
    } catch (err) {
      setError(err.message || 'Could not send code. Check the email and try again.')
    } finally {
      setLoading(false)
    }
  }

  // ── Email OTP: step 2 — verify code ─────────────────────
  const handleVerifyOtp = async (e) => {
    e.preventDefault()
    if (otp.length < 6) return
    setError('')
    setLoading(true)
    try {
      await verifyEmailOtp(email.trim(), otp.trim())
      navigate(from, { replace: true })
    } catch (err) {
      setError(err.message || 'Invalid or expired code. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div>
      <h1 style={{ fontSize: '1.4rem', fontWeight: 700, letterSpacing: '-0.02em', marginBottom: '6px', color: 'var(--color-text-primary)' }}>
        Welcome back
      </h1>
      <p style={{ fontSize: '0.875rem', color: 'var(--color-text-muted)', marginBottom: '28px' }}>
        Sign in to your TuneLink account
      </p>

      {/* Error banner */}
      {error && (
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: '10px', padding: '12px 14px', background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.3)', borderRadius: 'var(--radius-md)', marginBottom: '20px' }}>
          <AlertCircle size={15} color="var(--color-danger)" style={{ flexShrink: 0, marginTop: 1 }} />
          <p style={{ fontSize: '0.8rem', color: '#FCA5A5', lineHeight: 1.5 }}>{error}</p>
        </div>
      )}

      {/* Google */}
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

      {step === 'email' ? (
        <form onSubmit={handleSendOtp} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <Input
            label="Email address"
            type="email"
            placeholder="you@example.com"
            icon={Mail}
            value={email}
            onChange={e => setEmail(e.target.value)}
            required
            disabled={loading}
          />
          <Button type="submit" fullWidth disabled={loading || !email.trim()}>
            {loading ? 'Sending code…' : <><span>Send magic code</span> <ArrowRight size={15} /></>}
          </Button>
        </form>
      ) : (
        <form onSubmit={handleVerifyOtp} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <div style={{ padding: '12px 14px', background: 'var(--color-bg-elevated)', border: '1px solid var(--color-border)', borderRadius: 'var(--radius-md)' }}>
            <p style={{ fontSize: '0.825rem', color: 'var(--color-text-secondary)', lineHeight: 1.6 }}>
              Code sent to <strong style={{ color: 'var(--color-text-primary)' }}>{email}</strong>
            </p>
          </div>
          <Input
            label="6-digit code"
            type="text"
            inputMode="numeric"
            placeholder="123456"
            maxLength={6}
            value={otp}
            onChange={e => setOtp(e.target.value.replace(/\D/g, ''))}
            disabled={loading}
          />
          <Button type="submit" fullWidth disabled={loading || otp.length < 6}>
            {loading ? 'Verifying…' : 'Sign in'}
          </Button>
          <button type="button" onClick={() => { setStep('email'); setOtp(''); setError('') }}
            style={{ background: 'none', border: 'none', color: 'var(--color-text-muted)', fontSize: '0.8rem', cursor: 'pointer', fontFamily: 'var(--font-sans)' }}>
            ← Use a different email
          </button>
        </form>
      )}

      <p style={{ marginTop: '24px', textAlign: 'center', fontSize: '0.8rem', color: 'var(--color-text-muted)' }}>
        Don't have an account?{' '}
        <Link to="/register" style={{ color: 'var(--color-accent-light)', fontWeight: 500 }}>Sign up</Link>
      </p>
    </div>
  )
}
