-- ============================================================
-- TuneLink — Supabase SQL Schema
-- Run this entire file in the Supabase SQL Editor (once).
-- It is idempotent: safe to re-run (uses IF NOT EXISTS).
-- ============================================================

-- ── Extensions ────────────────────────────────────────────
-- pgcrypto gives us gen_random_uuid()
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ── profiles ──────────────────────────────────────────────
-- One row per authenticated user. Created automatically on
-- first sign-in via the handle_new_user() trigger below.
CREATE TABLE IF NOT EXISTS profiles (
  id            UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  username      TEXT UNIQUE NOT NULL,
  display_name  TEXT,
  bio           TEXT,
  avatar_url    TEXT,
  is_public     BOOLEAN NOT NULL DEFAULT TRUE,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS profiles_username_idx ON profiles(username);

-- ── playlists ─────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS playlists (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id        UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  youtube_id      TEXT NOT NULL,               -- YouTube playlist ID (e.g. PLxxxxxxx)
  title           TEXT NOT NULL,
  description     TEXT,
  thumbnail_url   TEXT,
  visibility      TEXT NOT NULL DEFAULT 'private'
                    CHECK (visibility IN ('private', 'invite_only', 'public')),
  song_count      INTEGER NOT NULL DEFAULT 0,
  synced_at       TIMESTAMPTZ,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (owner_id, youtube_id)                -- prevent duplicate imports
);

CREATE INDEX IF NOT EXISTS playlists_owner_idx      ON playlists(owner_id);
CREATE INDEX IF NOT EXISTS playlists_visibility_idx ON playlists(visibility);

-- ── songs ─────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS songs (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  playlist_id     UUID NOT NULL REFERENCES playlists(id) ON DELETE CASCADE,
  youtube_video_id TEXT NOT NULL,
  title           TEXT NOT NULL,
  channel_name    TEXT,
  thumbnail_url   TEXT,
  duration_seconds INTEGER,                    -- video duration in seconds
  position        INTEGER NOT NULL DEFAULT 0,  -- order within playlist
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS songs_playlist_idx ON songs(playlist_id);
CREATE INDEX IF NOT EXISTS songs_position_idx ON songs(playlist_id, position);

-- ── playlist_invites ──────────────────────────────────────
CREATE TABLE IF NOT EXISTS playlist_invites (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  playlist_id   UUID NOT NULL REFERENCES playlists(id) ON DELETE CASCADE,
  inviter_id    UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  invitee_id    UUID REFERENCES profiles(id) ON DELETE CASCADE,   -- null until accepted by email
  invitee_email TEXT,
  status        TEXT NOT NULL DEFAULT 'pending'
                  CHECK (status IN ('pending', 'accepted', 'declined')),
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (playlist_id, invitee_id)
);

CREATE INDEX IF NOT EXISTS invites_playlist_idx ON playlist_invites(playlist_id);
CREATE INDEX IF NOT EXISTS invites_invitee_idx  ON playlist_invites(invitee_id);
CREATE INDEX IF NOT EXISTS invites_inviter_idx  ON playlist_invites(inviter_id);

-- ── user_matches ──────────────────────────────────────────
-- Cached compatibility scores between two users.
-- user_a_id is always the smaller UUID to avoid duplicate pairs.
CREATE TABLE IF NOT EXISTS user_matches (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_a_id       UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  user_b_id       UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  score           SMALLINT NOT NULL DEFAULT 0 CHECK (score BETWEEN 0 AND 100),
  shared_channels INTEGER NOT NULL DEFAULT 0,
  computed_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_a_id, user_b_id),
  CHECK (user_a_id < user_b_id)               -- enforce canonical ordering
);

CREATE INDEX IF NOT EXISTS matches_user_a_idx ON user_matches(user_a_id);
CREATE INDEX IF NOT EXISTS matches_user_b_idx ON user_matches(user_b_id);

-- ── playlist_sync_logs ────────────────────────────────────
CREATE TABLE IF NOT EXISTS playlist_sync_logs (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  playlist_id     UUID NOT NULL REFERENCES playlists(id) ON DELETE CASCADE,
  status          TEXT NOT NULL CHECK (status IN ('success', 'error', 'in_progress')),
  songs_added     INTEGER NOT NULL DEFAULT 0,
  songs_removed   INTEGER NOT NULL DEFAULT 0,
  error_message   TEXT,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS sync_logs_playlist_idx ON playlist_sync_logs(playlist_id);

-- ============================================================
-- TRIGGERS
-- ============================================================

-- Auto-update updated_at on any row change
CREATE OR REPLACE FUNCTION touch_updated_at()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

DO $$ BEGIN
  CREATE TRIGGER profiles_updated_at
    BEFORE UPDATE ON profiles
    FOR EACH ROW EXECUTE FUNCTION touch_updated_at();
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TRIGGER playlists_updated_at
    BEFORE UPDATE ON playlists
    FOR EACH ROW EXECUTE FUNCTION touch_updated_at();
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TRIGGER invites_updated_at
    BEFORE UPDATE ON playlist_invites
    FOR EACH ROW EXECUTE FUNCTION touch_updated_at();
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- Auto-create a profile row when a new auth.users row is inserted
-- (fires after Google OAuth or Email OTP sign-up)
CREATE OR REPLACE FUNCTION handle_new_user()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER AS $$
DECLARE
  base_username TEXT;
  final_username TEXT;
  counter        INTEGER := 0;
BEGIN
  -- Derive a username from email or Google display name
  base_username := LOWER(
    REGEXP_REPLACE(
      COALESCE(
        NEW.raw_user_meta_data->>'preferred_username',
        SPLIT_PART(NEW.email, '@', 1)
      ),
      '[^a-z0-9_]', '', 'g'
    )
  );

  -- Ensure minimum length
  IF LENGTH(base_username) < 3 THEN
    base_username := 'user' || base_username;
  END IF;

  final_username := base_username;

  -- Resolve username collisions by appending a number
  LOOP
    EXIT WHEN NOT EXISTS (SELECT 1 FROM profiles WHERE username = final_username);
    counter := counter + 1;
    final_username := base_username || counter::TEXT;
  END LOOP;

  INSERT INTO profiles (id, username, display_name, avatar_url)
  VALUES (
    NEW.id,
    final_username,
    COALESCE(NEW.raw_user_meta_data->>'full_name', final_username),
    NEW.raw_user_meta_data->>'avatar_url'
  );

  RETURN NEW;
END;
$$;

DO $$ BEGIN
  CREATE TRIGGER on_auth_user_created
    AFTER INSERT ON auth.users
    FOR EACH ROW EXECUTE FUNCTION handle_new_user();
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- ============================================================
-- ROW LEVEL SECURITY
-- ============================================================

ALTER TABLE profiles          ENABLE ROW LEVEL SECURITY;
ALTER TABLE playlists         ENABLE ROW LEVEL SECURITY;
ALTER TABLE songs             ENABLE ROW LEVEL SECURITY;
ALTER TABLE playlist_invites  ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_matches      ENABLE ROW LEVEL SECURITY;
ALTER TABLE playlist_sync_logs ENABLE ROW LEVEL SECURITY;

-- ── profiles RLS ──────────────────────────────────────────
-- Anyone can read public profiles
DROP POLICY IF EXISTS "profiles: public read"  ON profiles;
CREATE POLICY "profiles: public read" ON profiles
  FOR SELECT USING (is_public = TRUE OR auth.uid() = id);

-- Only the owner can update their own profile
DROP POLICY IF EXISTS "profiles: owner update" ON profiles;
CREATE POLICY "profiles: owner update" ON profiles
  FOR UPDATE USING (auth.uid() = id);

-- ── playlists RLS ─────────────────────────────────────────
-- Owner can do anything
DROP POLICY IF EXISTS "playlists: owner all" ON playlists;
CREATE POLICY "playlists: owner all" ON playlists
  FOR ALL USING (auth.uid() = owner_id);

-- Public playlists are readable by everyone
DROP POLICY IF EXISTS "playlists: public read" ON playlists;
CREATE POLICY "playlists: public read" ON playlists
  FOR SELECT USING (visibility = 'public');

-- Invite-only playlists are readable by invited+accepted users
DROP POLICY IF EXISTS "playlists: invite read" ON playlists;
CREATE POLICY "playlists: invite read" ON playlists
  FOR SELECT USING (
    visibility = 'invite_only'
    AND EXISTS (
      SELECT 1 FROM playlist_invites
      WHERE playlist_id = playlists.id
        AND invitee_id  = auth.uid()
        AND status      = 'accepted'
    )
  );

-- ── songs RLS ─────────────────────────────────────────────
-- Songs inherit visibility from their parent playlist
DROP POLICY IF EXISTS "songs: readable with playlist" ON songs;
CREATE POLICY "songs: readable with playlist" ON songs
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM playlists p
      WHERE p.id = songs.playlist_id
        AND (
          p.owner_id   = auth.uid()
          OR p.visibility = 'public'
          OR (
            p.visibility = 'invite_only'
            AND EXISTS (
              SELECT 1 FROM playlist_invites pi
              WHERE pi.playlist_id = p.id
                AND pi.invitee_id  = auth.uid()
                AND pi.status      = 'accepted'
            )
          )
        )
    )
  );

-- Only playlist owner can insert/update/delete songs
DROP POLICY IF EXISTS "songs: owner write" ON songs;
CREATE POLICY "songs: owner write" ON songs
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM playlists p
      WHERE p.id = songs.playlist_id AND p.owner_id = auth.uid()
    )
  );

-- ── playlist_invites RLS ──────────────────────────────────
-- Inviter can see their sent invites
DROP POLICY IF EXISTS "invites: inviter read" ON playlist_invites;
CREATE POLICY "invites: inviter read" ON playlist_invites
  FOR SELECT USING (inviter_id = auth.uid());

-- Invitee can see invites addressed to them
DROP POLICY IF EXISTS "invites: invitee read" ON playlist_invites;
CREATE POLICY "invites: invitee read" ON playlist_invites
  FOR SELECT USING (invitee_id = auth.uid());

-- Playlist owner can create invites
DROP POLICY IF EXISTS "invites: owner insert" ON playlist_invites;
CREATE POLICY "invites: owner insert" ON playlist_invites
  FOR INSERT WITH CHECK (
    EXISTS (
      SELECT 1 FROM playlists p
      WHERE p.id = playlist_id AND p.owner_id = auth.uid()
    )
  );

-- Invitee can accept/decline; inviter can delete
DROP POLICY IF EXISTS "invites: update" ON playlist_invites;
CREATE POLICY "invites: update" ON playlist_invites
  FOR UPDATE USING (invitee_id = auth.uid() OR inviter_id = auth.uid());

DROP POLICY IF EXISTS "invites: delete" ON playlist_invites;
CREATE POLICY "invites: delete" ON playlist_invites
  FOR DELETE USING (inviter_id = auth.uid());

-- ── user_matches RLS ──────────────────────────────────────
DROP POLICY IF EXISTS "matches: participant read" ON user_matches;
CREATE POLICY "matches: participant read" ON user_matches
  FOR SELECT USING (user_a_id = auth.uid() OR user_b_id = auth.uid());

-- ── playlist_sync_logs RLS ────────────────────────────────
DROP POLICY IF EXISTS "sync_logs: owner read" ON playlist_sync_logs;
CREATE POLICY "sync_logs: owner read" ON playlist_sync_logs
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM playlists p
      WHERE p.id = playlist_id AND p.owner_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "sync_logs: owner write" ON playlist_sync_logs;
CREATE POLICY "sync_logs: owner write" ON playlist_sync_logs
  FOR INSERT WITH CHECK (
    EXISTS (
      SELECT 1 FROM playlists p
      WHERE p.id = playlist_id AND p.owner_id = auth.uid()
    )
  );

-- ============================================================
-- STORAGE
-- ============================================================
-- Run these in the Supabase Dashboard → Storage → Policies
-- OR paste here if you prefer SQL-only setup.

-- Create the avatars bucket (public read, owner write)
INSERT INTO storage.buckets (id, name, public)
VALUES ('avatars', 'avatars', TRUE)
ON CONFLICT (id) DO NOTHING;

-- Allow authenticated users to upload their own avatar
DROP POLICY IF EXISTS "avatars: owner upload" ON storage.objects;
CREATE POLICY "avatars: owner upload" ON storage.objects
  FOR INSERT WITH CHECK (
    bucket_id = 'avatars'
    AND auth.uid()::TEXT = (STORAGE.foldername(name))[1]
  );

-- Allow the owner to update/delete their avatar
DROP POLICY IF EXISTS "avatars: owner update" ON storage.objects;
CREATE POLICY "avatars: owner update" ON storage.objects
  FOR UPDATE USING (
    bucket_id = 'avatars'
    AND auth.uid()::TEXT = (STORAGE.foldername(name))[1]
  );

DROP POLICY IF EXISTS "avatars: owner delete" ON storage.objects;
CREATE POLICY "avatars: owner delete" ON storage.objects
  FOR DELETE USING (
    bucket_id = 'avatars'
    AND auth.uid()::TEXT = (STORAGE.foldername(name))[1]
  );

-- Public bucket — anyone can read
DROP POLICY IF EXISTS "avatars: public read" ON storage.objects;
CREATE POLICY "avatars: public read" ON storage.objects
  FOR SELECT USING (bucket_id = 'avatars');
