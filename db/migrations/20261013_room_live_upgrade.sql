-- Run after 20261013_relay_shared_canvas.sql in Supabase SQL Editor.
-- Allows the relay guesser to watch the drawing without revealing the prompt.
-- Keeps the short drawer chat visible only to non-guessers in the final turn.
CREATE OR REPLACE FUNCTION public.room_realtime_access(topic text, permission text)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $$
  SELECT (SELECT auth.uid()) IS NOT NULL AND EXISTS (
    SELECT 1 FROM public.game_members m
    JOIN public.game_rooms r ON r.id = m.room_id
    WHERE m.user_id = (SELECT auth.uid())
      AND r.expires_at > (extract(epoch from now()) * 1000)::bigint
      AND (r.visibility = 'public' OR r.host_user_id = (SELECT auth.uid()) OR EXISTS (
        SELECT 1 FROM public.friendships f
        WHERE f.user_low = LEAST(r.host_user_id, m.user_id)
          AND f.user_high = GREATEST(r.host_user_id, m.user_id)
          AND f.status = 'accepted'
      ))
      AND (
        (permission = 'state' AND topic = 'ye-room-state:' || r.id)
        OR (permission = 'art-read' AND topic = 'ye-room-art:' || r.id
          AND ((r.game_type = 'mafia' AND r.status = 'drawing' AND m.drawing IS NOT NULL)
            OR (r.game_type = 'relay' AND r.status = 'relay'
              AND r.turn_index < (SELECT count(*) - 1 FROM public.game_members x WHERE x.room_id = r.id))))
        OR (permission = 'art-write' AND topic = 'ye-room-art:' || r.id
          AND ((r.game_type = 'mafia' AND r.status = 'drawing')
            OR (r.game_type = 'relay' AND r.status = 'relay'
              AND r.turn_index < (SELECT count(*) - 1 FROM public.game_members x WHERE x.room_id = r.id)
              AND m.user_id = (SELECT x.user_id FROM public.game_members x
                WHERE x.room_id = r.id AND x.user_id <> r.guesser_user_id
                ORDER BY x.joined_at,x.user_id LIMIT 1 OFFSET r.turn_index))))
        OR (permission = 'chat' AND topic = 'ye-room-drawers-chat:' || r.id
          AND r.game_type = 'relay' AND r.status = 'relay'
          AND r.turn_index = (SELECT count(*) - 1 FROM public.game_members x WHERE x.room_id = r.id)
          AND m.user_id <> r.guesser_user_id)
      )
  );
$$;
REVOKE ALL ON FUNCTION public.room_realtime_access(text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.room_realtime_access(text, text) TO authenticated;

DROP POLICY IF EXISTS "room drawers chat receive" ON realtime.messages;
CREATE POLICY "room drawers chat receive" ON realtime.messages FOR SELECT TO authenticated
USING (extension = 'broadcast' AND public.room_realtime_access((SELECT realtime.topic()), 'chat'));
DROP POLICY IF EXISTS "room drawers chat send" ON realtime.messages;
CREATE POLICY "room drawers chat send" ON realtime.messages FOR INSERT TO authenticated
WITH CHECK (extension = 'broadcast' AND public.room_realtime_access((SELECT realtime.topic()), 'chat'));

-- Friend invitations are stored as notifications and removed from the room link
-- automatically when the room is deleted.
ALTER TABLE public.app_notifications
  ADD COLUMN IF NOT EXISTS room_id TEXT REFERENCES public.game_rooms(id) ON DELETE SET NULL;
ALTER TABLE public.app_notifications DROP CONSTRAINT IF EXISTS app_notifications_kind_check;
ALTER TABLE public.app_notifications ADD CONSTRAINT app_notifications_kind_check
  CHECK (kind IN ('friend_request','friend_accept','question_invite','question_solved','question_finished','room_invite'));
CREATE INDEX IF NOT EXISTS app_notifications_room_invite_idx
  ON public.app_notifications(room_id,recipient_id) WHERE kind='room_invite';
