-- ============================================================
-- Milestone 5 — RLS Policies: playlist_invites
-- Run this in the Supabase SQL editor (Dashboard → SQL Editor)
-- ============================================================

-- Enable RLS on the table (may already be enabled)
ALTER TABLE public.playlist_invites ENABLE ROW LEVEL SECURITY;

-- ── SELECT ────────────────────────────────────────────────
-- Authenticated users can see:
--   a) invites they SENT (inviter_id = their UID)
--   b) invites they RECEIVED (invitee_id = their UID)
CREATE POLICY "invite_select"
  ON public.playlist_invites
  FOR SELECT
  USING (
    auth.uid() = inviter_id
    OR auth.uid() = invitee_id
  );

-- ── INSERT ────────────────────────────────────────────────
-- A user can only INSERT an invite if:
--   a) they are setting themselves as inviter_id
--   b) they OWN the playlist being invited to
CREATE POLICY "invite_insert"
  ON public.playlist_invites
  FOR INSERT
  WITH CHECK (
    auth.uid() = inviter_id
    AND EXISTS (
      SELECT 1
      FROM public.playlists
      WHERE id = playlist_id
        AND owner_id = auth.uid()
    )
  );

-- ── UPDATE ────────────────────────────────────────────────
-- Only the INVITEE can update status (accept / decline).
-- Inviter cannot alter status — they must delete to cancel.
CREATE POLICY "invite_update_by_invitee"
  ON public.playlist_invites
  FOR UPDATE
  USING (auth.uid() = invitee_id)
  WITH CHECK (
    auth.uid() = invitee_id
    AND status IN ('accepted', 'declined')
  );

-- ── DELETE ────────────────────────────────────────────────
-- Only the INVITER can delete (cancel) an invite.
CREATE POLICY "invite_delete_by_inviter"
  ON public.playlist_invites
  FOR DELETE
  USING (auth.uid() = inviter_id);


-- ============================================================
-- Playlist visibility enforcement
-- (If not already in your schema — add to playlists table)
-- ============================================================

-- Enable RLS on playlists (if not already done)
ALTER TABLE public.playlists ENABLE ROW LEVEL SECURITY;

-- Public playlists: anyone can read
CREATE POLICY "playlists_select_public"
  ON public.playlists
  FOR SELECT
  USING (visibility = 'public');

-- Private / invite-only: owner can always read
CREATE POLICY "playlists_select_owner"
  ON public.playlists
  FOR SELECT
  USING (auth.uid() = owner_id);

-- Invite-only: invited + accepted users can read
CREATE POLICY "playlists_select_invited"
  ON public.playlists
  FOR SELECT
  USING (
    visibility = 'invite_only'
    AND EXISTS (
      SELECT 1
      FROM public.playlist_invites
      WHERE playlist_id = playlists.id
        AND invitee_id  = auth.uid()
        AND status      = 'accepted'
    )
  );

-- Only the owner can INSERT / UPDATE / DELETE their playlists
CREATE POLICY "playlists_insert_owner"
  ON public.playlists
  FOR INSERT
  WITH CHECK (auth.uid() = owner_id);

CREATE POLICY "playlists_update_owner"
  ON public.playlists
  FOR UPDATE
  USING (auth.uid() = owner_id);

CREATE POLICY "playlists_delete_owner"
  ON public.playlists
  FOR DELETE
  USING (auth.uid() = owner_id);


-- ============================================================
-- Profiles: allow public read of is_public profiles
-- ============================================================

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

-- Anyone can read public profiles
CREATE POLICY "profiles_select_public"
  ON public.profiles
  FOR SELECT
  USING (is_public = true OR auth.uid() = id);

-- Users can only update their own profile
CREATE POLICY "profiles_update_own"
  ON public.profiles
  FOR UPDATE
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

-- profiles are auto-inserted by a trigger on auth.users
-- (you likely already have an insert policy from Milestone 1)
-- If not, add:
CREATE POLICY "profiles_insert_own"
  ON public.profiles
  FOR INSERT
  WITH CHECK (auth.uid() = id);
