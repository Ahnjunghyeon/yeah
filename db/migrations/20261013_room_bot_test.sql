-- Run after 20261013_room_live_upgrade.sql, before deploying bot test rooms.
-- Bots are synthetic room seats, never auth users. The room owner alone can enter a test room.
ALTER TABLE public.game_rooms ADD COLUMN IF NOT EXISTS test_mode BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE public.relay_entries ADD COLUMN IF NOT EXISTS bot_id UUID;

CREATE TABLE IF NOT EXISTS public.room_test_bots (
  room_id TEXT NOT NULL REFERENCES public.game_rooms(id) ON DELETE CASCADE,
  bot_id UUID NOT NULL DEFAULT gen_random_uuid(),
  nickname TEXT NOT NULL,
  ready BOOLEAN NOT NULL DEFAULT FALSE,
  drawing TEXT,
  drawing_aspect DOUBLE PRECISION NOT NULL DEFAULT 1.4705882352941178,
  vote_for UUID,
  joined_at BIGINT NOT NULL,
  PRIMARY KEY(room_id,bot_id)
);
ALTER TABLE public.room_test_bots ENABLE ROW LEVEL SECURITY;
CREATE INDEX IF NOT EXISTS room_test_bots_room_idx ON public.room_test_bots(room_id,joined_at);
ALTER TABLE public.relay_entries DROP CONSTRAINT IF EXISTS relay_entries_bot_id_fkey;
ALTER TABLE public.relay_entries ADD CONSTRAINT relay_entries_bot_id_fkey
  FOREIGN KEY(room_id,bot_id) REFERENCES public.room_test_bots(room_id,bot_id) ON DELETE CASCADE;
DROP TRIGGER IF EXISTS room_test_bot_state_broadcast ON public.room_test_bots;
CREATE TRIGGER room_test_bot_state_broadcast AFTER INSERT OR UPDATE OR DELETE ON public.room_test_bots
  FOR EACH ROW EXECUTE FUNCTION public.broadcast_game_room_state();

-- Same private channels as a real room, with the owner's test seats counted in relay turns.
CREATE OR REPLACE FUNCTION public.room_realtime_access(topic text, permission text)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT (SELECT auth.uid()) IS NOT NULL AND EXISTS (
    SELECT 1 FROM public.game_members m JOIN public.game_rooms r ON r.id=m.room_id
    WHERE m.user_id=(SELECT auth.uid())
      AND r.expires_at>(extract(epoch from now())*1000)::bigint
      AND (r.test_mode AND r.host_user_id=(SELECT auth.uid()) OR NOT r.test_mode AND
        (r.visibility='public' OR r.host_user_id=(SELECT auth.uid()) OR EXISTS (
          SELECT 1 FROM public.friendships f WHERE f.user_low=LEAST(r.host_user_id,m.user_id)
            AND f.user_high=GREATEST(r.host_user_id,m.user_id) AND f.status='accepted')))
      AND (
        (permission='state' AND topic='ye-room-state:'||r.id)
        OR (permission='art-read' AND topic='ye-room-art:'||r.id AND (
          (r.game_type='mafia' AND r.status='drawing' AND m.drawing IS NOT NULL)
          OR (r.game_type='relay' AND r.status='relay' AND r.turn_index <
            (SELECT count(*)-1 FROM (SELECT user_id FROM public.game_members x WHERE x.room_id=r.id
              UNION ALL SELECT bot_id FROM public.room_test_bots b WHERE b.room_id=r.id) seats))))
        OR (permission='art-write' AND topic='ye-room-art:'||r.id AND (
          (r.game_type='mafia' AND r.status='drawing') OR
          (r.game_type='relay' AND r.status='relay' AND r.turn_index <
            (SELECT count(*)-1 FROM (SELECT user_id FROM public.game_members x WHERE x.room_id=r.id
              UNION ALL SELECT bot_id FROM public.room_test_bots b WHERE b.room_id=r.id) seats)
            AND (r.test_mode OR m.user_id=(SELECT x.user_id FROM public.game_members x
              WHERE x.room_id=r.id AND x.user_id<>r.guesser_user_id
              ORDER BY x.joined_at,x.user_id LIMIT 1 OFFSET r.turn_index)))))
        OR (permission='chat' AND topic='ye-room-drawers-chat:'||r.id
          AND r.game_type='relay' AND r.status='relay' AND r.turn_index=
            (SELECT count(*)-1 FROM (SELECT user_id FROM public.game_members x WHERE x.room_id=r.id
              UNION ALL SELECT bot_id FROM public.room_test_bots b WHERE b.room_id=r.id) seats)
          AND m.user_id<>r.guesser_user_id)
      )
  );
$$;
REVOKE ALL ON FUNCTION public.room_realtime_access(text,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.room_realtime_access(text,text) TO authenticated;
