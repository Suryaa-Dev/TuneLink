-- ================================================================
-- Migration: notifications
-- Run in Supabase Dashboard → SQL Editor
-- ================================================================

-- ── Table ────────────────────────────────────────────────────────
CREATE TABLE public.notifications (
  id           uuid        NOT NULL DEFAULT gen_random_uuid(),
  recipient_id uuid        NOT NULL,   -- who receives this notification
  actor_id     uuid        NOT NULL,   -- who triggered it
  type         text        NOT NULL,   -- 'comment' | 'reply' | 'invite_accepted' | 'invite_received'
  -- Contextual FK fields (all nullable — not all types use all fields)
  comment_id   uuid        NULL,
  song_id      uuid        NULL,
  playlist_id  uuid        NULL,
  -- Denormalised display fields so the notification is self-contained
  -- (avoids joins on the notification list page)
  song_title      text     NULL,
  playlist_title  text     NULL,
  comment_body    text     NULL,       -- first 200 chars of the comment
  is_read      boolean     NOT NULL DEFAULT false,
  created_at   timestamptz NOT NULL DEFAULT now(),

  CONSTRAINT notifications_pkey PRIMARY KEY (id),
  CONSTRAINT notifications_recipient_id_fkey
    FOREIGN KEY (recipient_id) REFERENCES public.profiles (id) ON DELETE CASCADE,
  CONSTRAINT notifications_actor_id_fkey
    FOREIGN KEY (actor_id)     REFERENCES public.profiles (id) ON DELETE CASCADE,
  CONSTRAINT notifications_comment_id_fkey
    FOREIGN KEY (comment_id)   REFERENCES public.song_comments (id) ON DELETE CASCADE,
  CONSTRAINT notifications_song_id_fkey
    FOREIGN KEY (song_id)      REFERENCES public.songs (id)     ON DELETE CASCADE,
  CONSTRAINT notifications_playlist_id_fkey
    FOREIGN KEY (playlist_id)  REFERENCES public.playlists (id) ON DELETE CASCADE,
  CONSTRAINT notifications_type_check CHECK (
    type = ANY (ARRAY[
      'comment',          -- owner got a comment on their playlist song
      'reply',            -- user got a reply to their comment
      'invite_accepted',  -- your invite was accepted
      'invite_received'   -- you received a new invite
    ])
  )
);

CREATE INDEX notifications_recipient_idx ON public.notifications (recipient_id);
CREATE INDEX notifications_is_read_idx   ON public.notifications (recipient_id, is_read);
CREATE INDEX notifications_created_idx   ON public.notifications (created_at DESC);

-- ── RLS ──────────────────────────────────────────────────────────
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;

-- Users can only see their own notifications
CREATE POLICY "notifications_select"
  ON public.notifications FOR SELECT
  USING (auth.uid() = recipient_id);

-- Only the DB trigger (SECURITY DEFINER) inserts notifications
-- Users can update only their own (to mark read)
CREATE POLICY "notifications_update"
  ON public.notifications FOR UPDATE
  USING (auth.uid() = recipient_id)
  WITH CHECK (auth.uid() = recipient_id);

-- Users can delete their own notifications
CREATE POLICY "notifications_delete"
  ON public.notifications FOR DELETE
  USING (auth.uid() = recipient_id);

-- ── Trigger function: fires on song_comments INSERT ──────────────
-- Creates two kinds of notifications:
--   1. 'comment' → notify the playlist OWNER when an invited user comments
--   2. 'reply'   → notify the PARENT comment author when a reply is posted
CREATE OR REPLACE FUNCTION public.notify_on_comment()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_playlist_owner  uuid;
  v_playlist_title  text;
  v_song_title      text;
  v_parent_author   uuid;
  v_comment_preview text;
BEGIN
  -- Truncate body to 200 chars for the preview
  v_comment_preview := left(NEW.body, 200);

  -- Fetch playlist owner + title
  SELECT p.owner_id, p.title
  INTO v_playlist_owner, v_playlist_title
  FROM public.playlists p
  WHERE p.id = NEW.playlist_id;

  -- Fetch song title
  SELECT s.title
  INTO v_song_title
  FROM public.songs s
  WHERE s.id = NEW.song_id;

  -- ── 1. Notify playlist owner of a new top-level comment ─────
  IF NEW.parent_id IS NULL AND NEW.author_id <> v_playlist_owner THEN
    INSERT INTO public.notifications (
      recipient_id, actor_id, type,
      comment_id, song_id, playlist_id,
      song_title, playlist_title, comment_body
    ) VALUES (
      v_playlist_owner, NEW.author_id, 'comment',
      NEW.id, NEW.song_id, NEW.playlist_id,
      v_song_title, v_playlist_title, v_comment_preview
    );
  END IF;

  -- ── 2. Notify parent comment author of a reply ───────────────
  IF NEW.parent_id IS NOT NULL THEN
    SELECT author_id INTO v_parent_author
    FROM public.song_comments
    WHERE id = NEW.parent_id;

    -- Don't notify if replying to yourself
    IF v_parent_author IS NOT NULL AND v_parent_author <> NEW.author_id THEN
      INSERT INTO public.notifications (
        recipient_id, actor_id, type,
        comment_id, song_id, playlist_id,
        song_title, playlist_title, comment_body
      ) VALUES (
        v_parent_author, NEW.author_id, 'reply',
        NEW.id, NEW.song_id, NEW.playlist_id,
        v_song_title, v_playlist_title, v_comment_preview
      );
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER on_comment_insert
  AFTER INSERT ON public.song_comments
  FOR EACH ROW EXECUTE FUNCTION public.notify_on_comment();

-- ── Trigger function: fires on playlist_invites INSERT / UPDATE ──
CREATE OR REPLACE FUNCTION public.notify_on_invite()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_playlist_title text;
BEGIN
  SELECT title INTO v_playlist_title
  FROM public.playlists WHERE id = NEW.playlist_id;

  -- New invite created → notify invitee (if resolved to a user)
  IF TG_OP = 'INSERT' AND NEW.invitee_id IS NOT NULL THEN
    INSERT INTO public.notifications (
      recipient_id, actor_id, type,
      playlist_id, playlist_title
    ) VALUES (
      NEW.invitee_id, NEW.inviter_id, 'invite_received',
      NEW.playlist_id, v_playlist_title
    );
  END IF;

  -- Invite accepted → notify the inviter
  IF TG_OP = 'UPDATE'
    AND OLD.status = 'pending'
    AND NEW.status = 'accepted'
    AND NEW.invitee_id IS NOT NULL
  THEN
    INSERT INTO public.notifications (
      recipient_id, actor_id, type,
      playlist_id, playlist_title
    ) VALUES (
      NEW.inviter_id, NEW.invitee_id, 'invite_accepted',
      NEW.playlist_id, v_playlist_title
    );
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER on_invite_change
  AFTER INSERT OR UPDATE ON public.playlist_invites
  FOR EACH ROW EXECUTE FUNCTION public.notify_on_invite();

-- Allow the trigger (SECURITY DEFINER, runs as owner) to insert notifications
-- This is needed because RLS blocks INSERT without an explicit policy for service role
-- We rely on SECURITY DEFINER bypassing RLS for the trigger inserts.
-- No extra INSERT policy needed for anon/authenticated — only the trigger inserts.
