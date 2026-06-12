-- ================================================================
-- Fix: song_comments RLS — infinite recursion patch
-- Drop the broken policy and replace with a non-recursive one.
-- Run in Supabase Dashboard → SQL Editor
-- ================================================================

-- Drop the offending policy first
DROP POLICY IF EXISTS "comments_select" ON public.song_comments;

-- ── Replacement SELECT policy (no self-join) ─────────────────────
--
-- A user can read a comment if ANY of:
--   1. They are the playlist owner
--   2. They are the comment author  (their own top-level comments)
--   3. They are the author of the PARENT comment
--      — but we CANNOT look up parent.author_id here because that
--        would re-enter this policy on song_comments.
--      Instead we handle parent visibility in a security-definer
--      helper function below, which bypasses RLS for that one lookup.
--
-- Simplest safe approach: expose top-level comments to their author
-- AND all direct replies to anyone who can see the parent, using a
-- SECURITY DEFINER function so the inner lookup skips RLS.

-- 1. Helper function (runs as postgres superuser, bypasses RLS)
CREATE OR REPLACE FUNCTION public.comment_parent_author(p_parent_id uuid)
RETURNS uuid
LANGUAGE sql
SECURITY DEFINER
STABLE
AS $$
  SELECT author_id FROM public.song_comments WHERE id = p_parent_id LIMIT 1;
$$;

-- Grant execute to authenticated users
GRANT EXECUTE ON FUNCTION public.comment_parent_author(uuid) TO authenticated;

-- 2. New SELECT policy — no recursive subquery
CREATE POLICY "comments_select"
  ON public.song_comments
  FOR SELECT
  USING (
    -- Playlist owner sees everything on their playlists
    EXISTS (
      SELECT 1 FROM public.playlists p
      WHERE p.id = playlist_id
        AND p.owner_id = auth.uid()
    )
    OR
    -- Author sees their own comments
    author_id = auth.uid()
    OR
    -- User sees replies to their own comments
    -- (uses the security-definer helper to look up parent author without re-entering RLS)
    (
      parent_id IS NOT NULL
      AND public.comment_parent_author(parent_id) = auth.uid()
    )
  );
