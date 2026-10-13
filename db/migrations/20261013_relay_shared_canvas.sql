-- Run after 20261013_member_rooms.sql and 20261013_room_realtime.sql.
-- The final guesser stays outside the art channel until the drawing is complete.
ALTER TABLE public.game_rooms ADD COLUMN IF NOT EXISTS guesser_user_id UUID;
-- Rooms already in progress can finish with the last joined member as guesser.
UPDATE public.game_rooms r
SET guesser_user_id = (
  SELECT m.user_id FROM public.game_members m WHERE m.room_id = r.id
  ORDER BY m.joined_at DESC, m.user_id DESC LIMIT 1
)
WHERE r.game_type = 'relay' AND r.status = 'relay' AND r.guesser_user_id IS NULL;

CREATE OR REPLACE FUNCTION public.room_realtime_access(topic text, permission text)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $$
  SELECT (SELECT auth.uid()) IS NOT NULL AND EXISTS (
    SELECT 1 FROM public.game_members m
    JOIN public.game_rooms r ON r.id = m.room_id
    WHERE m.user_id = (SELECT auth.uid())
      AND r.expires_at > (extract(epoch from now()) * 1000)::bigint
      AND (
        r.visibility = 'public' OR r.host_user_id = (SELECT auth.uid()) OR EXISTS (
          SELECT 1 FROM public.friendships f
          WHERE f.user_low = LEAST(r.host_user_id, m.user_id)
            AND f.user_high = GREATEST(r.host_user_id, m.user_id)
            AND f.status = 'accepted'
        )
      )
      AND (
        (permission = 'state' AND topic = 'ye-room-state:' || r.id)
        OR (permission = 'art-read' AND topic = 'ye-room-art:' || r.id
          AND ((r.game_type = 'mafia' AND r.status = 'drawing' AND m.drawing IS NOT NULL)
            OR (r.game_type = 'relay' AND r.status = 'relay'
              AND r.turn_index < (SELECT count(*) - 1 FROM public.game_members x WHERE x.room_id = r.id)
              AND m.user_id <> r.guesser_user_id)))
        OR (permission = 'art-write' AND topic = 'ye-room-art:' || r.id
          AND ((r.game_type = 'mafia' AND r.status = 'drawing')
            OR (r.game_type = 'relay' AND r.status = 'relay'
              AND r.turn_index < (SELECT count(*) - 1 FROM public.game_members x WHERE x.room_id = r.id)
              AND m.user_id = (SELECT x.user_id FROM public.game_members x
                WHERE x.room_id = r.id AND x.user_id <> r.guesser_user_id
                ORDER BY x.joined_at,x.user_id LIMIT 1 OFFSET r.turn_index))))
      )
  );
$$;
REVOKE ALL ON FUNCTION public.room_realtime_access(text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.room_realtime_access(text, text) TO authenticated;
