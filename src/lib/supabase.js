import { createClient } from '@supabase/supabase-js'

/**
 * supabase.js
 * Single Supabase client instance used across the entire app.
 * All Supabase calls (auth, db queries, storage) go through this client.
 *
 * Environment variables are set in .env.local (never commit that file).
 * Vite exposes them on import.meta.env.
 */

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY

if (!supabaseUrl || !supabaseAnonKey) {
  console.warn(
    '[TuneLink] Supabase env vars missing. ' +
    'Create .env.local with VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY.'
  )
}

export const supabase = createClient(
  supabaseUrl || 'https://placeholder.supabase.co',
  supabaseAnonKey || 'placeholder-key',
  {
    auth: {
      // Persist session across page reloads using localStorage
      persistSession: true,
      // Auto-refresh the JWT before it expires
      autoRefreshToken: true,
      // Detect OAuth redirects automatically
      detectSessionInUrl: true,
    },
  }
)

export default supabase
