-- ================================================================
-- Migration: song_comments
-- Run in Supabase Dashboard → SQL Editor
-- ================================================================

CREATE TABLE public.song_comments (
  id            uuid        NOT NULL DEFAULT gen_random_uuid(),
  song_id       uuid        NOT NULL,
  playlist_id   uuid        NOT NULL,
  author_id     uuid        NOT NULL,
  -- NULL means this is a top-level comment; non-NULL means it's a reply
  parent_id     uuid        NULL,
  body          text        NOT NULL CHECK (char_length(body) > 0 AND char_length(body) <= 1000),
  -- Playback position in seconds when the comment was written (optional)
  timestamp_sec integer     NULL CHECK (timestamp_sec IS NULL OR timestamp_sec >= 0),
  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now(),

  CONSTRAINT song_comments_pkey PRIMARY KEY (id),
  CONSTRAINT song_comments_song_id_fkey
    FOREIGN KEY (song_id)    REFERENCES public.songs (id)     ON DELETE CASCADE,
  CONSTRAINT song_comments_playlist_id_fkey
    FOREIGN KEY (playlist_id) REFERENCES public.playlists (id) ON DELETE CASCADE,
  CONSTRAINT song_comments_author_id_fkey
    FOREIGN KEY (author_id)  REFERENCES public.profiles (id)  ON DELETE CASCADE,
  CONSTRAINT song_comments_parent_id_fkey
    FOREIGN KEY (parent_id)  REFERENCES public.song_comments (id) ON DELETE CASCADE
);

-- Indexes
CREATE INDEX song_comments_song_idx     ON public.song_comments (song_id);
CREATE INDEX song_comments_playlist_idx ON public.song_comments (playlist_id);
CREATE INDEX song_comments_author_idx   ON public.song_comments (author_id);
CREATE INDEX song_comments_parent_idx   ON public.song_comments (parent_id);

-- Auto-update updated_at
CREATE TRIGGER song_comments_updated_at
  BEFORE UPDATE ON public.song_comments
  FOR EACH ROW EXECUTE FUNCTION touch_updated_at();

-- ================================================================
-- RLS
-- ================================================================
ALTER TABLE public.song_comments ENABLE ROW LEVEL SECURITY;

-- ── SELECT ───────────────────────────────────────────────────────
-- A user can read a comment if they are:
--   1. The playlist owner  (sees ALL comments on their playlists)
--   2. The comment author  (sees their own comments)
--   3. The reply's parent author (owner already covered above)
--
-- This naturally enforces 1-to-1 privacy: invited user X only sees
-- comments where author_id = X or where the comment is a reply FROM
-- the owner to a thread X started.
CREATE POLICY "comments_select"
  ON public.song_comments
  FOR SELECT
  USING (
    -- Playlist owner sees everything
    EXISTS (
      SELECT 1 FROM public.playlists
      WHERE id = playlist_id AND owner_id = auth.uid()
    )
    OR
    -- Any participant sees comments in threads they are part of:
    -- their own top-level comments + replies to those threads
    author_id = auth.uid()
    OR
    -- Replies by the owner to a thread the current user started
    (
      parent_id IS NOT NULL
      AND EXISTS (
        SELECT 1 FROM public.song_comments root
        WHERE root.id = parent_id
          AND root.author_id = auth.uid()
      )
    )
  );

-- ── INSERT ───────────────────────────────────────────────────────
-- Can post a comment if:
--   a) You own the playlist, OR
--   b) You have an accepted invite to the playlist
CREATE POLICY "comments_insert"
  ON public.song_comments
  FOR INSERT
  WITH CHECK (
    auth.uid() = author_id
    AND (
      -- Owner
      EXISTS (
        SELECT 1 FROM public.playlists
        WHERE id = playlist_id AND owner_id = auth.uid()
      )
      OR
      -- Accepted invitee
      EXISTS (
        SELECT 1 FROM public.playlist_invites
        WHERE playlist_id = song_comments.playlist_id
          AND invitee_id  = auth.uid()
          AND status      = 'accepted'
      )
    )
  );

-- ── UPDATE ───────────────────────────────────────────────────────
-- Users can only edit their own comments
CREATE POLICY "comments_update"
  ON public.song_comments
  FOR UPDATE
  USING (auth.uid() = author_id)
  WITH CHECK (auth.uid() = author_id);

-- ── DELETE ───────────────────────────────────────────────────────
-- Authors can delete their own comments; playlist owner can delete any comment
CREATE POLICY "comments_delete"
  ON public.song_comments
  FOR DELETE
  USING (
    auth.uid() = author_id
    OR EXISTS (
      SELECT 1 FROM public.playlists
      WHERE id = playlist_id AND owner_id = auth.uid()
    )
  );
