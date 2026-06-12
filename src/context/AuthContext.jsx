import { createContext, useContext, useEffect, useState, useCallback } from 'react'
import { supabase } from '@/lib/supabase.js'

/**
 * AuthContext
 * ──────────
 * Provides session, user, and profile state to the entire app.
 * Wrap the app in <AuthProvider> (done in main.jsx).
 *
 * Consumers: use the useAuth() hook — never consume context directly.
 *
 * State shape:
 *   session   – Supabase Session | null
 *   user      – Supabase User | null  (from session)
 *   profile   – profiles row | null   (from our DB)
 *   loading   – true while the initial session check is in flight
 */

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [session, setSession]   = useState(null)
  const [profile, setProfile]   = useState(null)
  const [loading, setLoading]   = useState(true)   // true until first auth check

  // ── Fetch the profile row for a given user ID ──────────
  const fetchProfile = useCallback(async (userId) => {
    if (!userId) {
      setProfile(null)
      return
    }
    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', userId)
      .single()

    if (error) {
      console.warn('[AuthContext] fetchProfile error:', error.message)
      setProfile(null)
    } else {
      setProfile(data)
    }
  }, [])

  // ── Bootstrap: restore session from localStorage on mount ─
  useEffect(() => {
    let mounted = true

    supabase.auth.getSession().then(({ data: { session } }) => {
      if (!mounted) return
      setSession(session)
      fetchProfile(session?.user?.id).finally(() => {
        if (mounted) setLoading(false)
      })
    })

    // Listen for auth state changes (login, logout, token refresh)
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      async (_event, newSession) => {
        if (!mounted) return
        setSession(newSession)
        await fetchProfile(newSession?.user?.id)
        setLoading(false)
      }
    )

    return () => {
      mounted = false
      subscription.unsubscribe()
    }
  }, [fetchProfile])

  // ── Auth actions ───────────────────────────────────────

  /** Sign in with Google OAuth (redirect flow) */
  const signInWithGoogle = async () => {
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: `${window.location.origin}/dashboard`,
      },
    })
    if (error) throw error
  }

  /** Send Email OTP (magic link / OTP) */
  const sendEmailOtp = async (email) => {
    const { error } = await supabase.auth.signInWithOtp({
      email,
      options: {
        shouldCreateUser: true,          // creates user if first time
        emailRedirectTo: `${window.location.origin}/dashboard`,
      },
    })
    if (error) throw error
  }

  /** Verify Email OTP token */
  const verifyEmailOtp = async (email, token) => {
    const { data, error } = await supabase.auth.verifyOtp({
      email,
      token,
      type: 'email',
    })
    if (error) throw error
    return data
  }

  /** Sign out and clear local state */
  const signOut = async () => {
    await supabase.auth.signOut()
    setSession(null)
    setProfile(null)
  }

  /**
   * Update the current user's profile row.
   * Pass only the fields you want to change.
   */
  const updateProfile = async (updates) => {
    if (!session?.user?.id) throw new Error('Not authenticated')

    const { data, error } = await supabase
      .from('profiles')
      .update({ ...updates, updated_at: new Date().toISOString() })
      .eq('id', session.user.id)
      .select()
      .single()

    if (error) throw error
    setProfile(data)
    return data
  }

  /**
   * Upload a profile picture to Supabase Storage and update the profile row.
   * @param {File} file — the image file selected by the user
   * @returns {string} — the public URL of the uploaded avatar
   */
  const uploadAvatar = async (file) => {
    if (!session?.user?.id) throw new Error('Not authenticated')

    const ext  = file.name.split('.').pop()
    const path = `${session.user.id}/avatar.${ext}`

    const { error: uploadError } = await supabase.storage
      .from('avatars')
      .upload(path, file, { upsert: true })

    if (uploadError) throw uploadError

    const { data: { publicUrl } } = supabase.storage
      .from('avatars')
      .getPublicUrl(path)

    await updateProfile({ avatar_url: publicUrl })
    return publicUrl
  }

  // ── Expose via context ────────────────────────────────

  const value = {
    // State
    session,
    user: session?.user ?? null,
    profile,
    loading,
    isAuthenticated: !!session,

    // Actions
    signInWithGoogle,
    sendEmailOtp,
    verifyEmailOtp,
    signOut,
    updateProfile,
    uploadAvatar,
    refreshProfile: () => fetchProfile(session?.user?.id),
  }

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  )
}

/**
 * useAuth
 * Hook to consume AuthContext from any component.
 * Throws if used outside <AuthProvider>.
 */
export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>')
  return ctx
}

export default AuthContext
