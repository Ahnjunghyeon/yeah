-- Apply once in Supabase SQL Editor after 20261014_live_recovery_presence.sql.
-- Repeat-safe. Chat messages are Broadcast only; there is no chat history table.
BEGIN;

CREATE TABLE IF NOT EXISTS public.room_word_history (
  user_id UUID NOT NULL REFERENCES public.user_profiles(user_id) ON DELETE CASCADE,
  pair_key TEXT NOT NULL,
  category TEXT NOT NULL,
  used_at BIGINT NOT NULL,
  PRIMARY KEY(user_id,pair_key)
);
ALTER TABLE public.room_word_history ENABLE ROW LEVEL SECURITY;
-- Only the authenticated Next.js server uses this table, like game_members.

CREATE TABLE IF NOT EXISTS public.room_chat_cooldowns (
  room_id TEXT NOT NULL REFERENCES public.game_rooms(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.user_profiles(user_id) ON DELETE CASCADE,
  last_sent_at BIGINT NOT NULL,
  PRIMARY KEY(room_id,user_id)
);
ALTER TABLE public.room_chat_cooldowns ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.room_realtime_access(topic text, permission text)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT (SELECT auth.uid()) IS NOT NULL AND EXISTS (
  SELECT 1 FROM public.game_members m JOIN public.game_rooms r ON r.id=m.room_id
  WHERE m.user_id=(SELECT auth.uid()) AND r.expires_at>(extract(epoch from now())*1000)::bigint
   AND (r.test_mode AND r.host_user_id=m.user_id OR NOT r.test_mode AND
    (r.visibility='public' OR r.host_user_id=m.user_id OR EXISTS (SELECT 1 FROM public.friendships f
     WHERE f.user_low=LEAST(r.host_user_id,m.user_id) AND f.user_high=GREATEST(r.host_user_id,m.user_id) AND f.status='accepted')))
   AND (
    (permission='state' AND topic='ye-room-state:'||r.id)
    OR (permission IN ('art-read','art-write') AND topic='ye-room-art:'||r.id||':'||r.round_id::text||':'||r.turn_index::text
     AND ((r.game_type='mafia' AND r.status='drawing' AND (permission='art-write' OR m.drawing IS NOT NULL))
      OR (r.game_type='relay' AND r.status='relay' AND r.turn_index <
       ((SELECT count(*) FROM public.game_members x WHERE x.room_id=r.id)+(SELECT count(*) FROM public.room_test_bots b WHERE b.room_id=r.id)-1)
       AND (permission='art-read' OR r.test_mode OR m.user_id=(SELECT x.user_id FROM public.game_members x
        WHERE x.room_id=r.id AND x.user_id<>r.guesser_user_id ORDER BY x.joined_at,x.user_id LIMIT 1 OFFSET r.turn_index)))))
    OR (permission='chat' AND (
       (topic='ye-room-lobby-chat:'||r.id||':'||r.round_id::text AND r.status='waiting')
       OR (topic='ye-room-mafia-chat:'||r.id||':'||r.round_id::text AND r.game_type='mafia'
        AND r.status='drawing' AND m.drawing IS NOT NULL)
       OR (topic='ye-room-drawers-chat:'||r.id AND r.game_type='relay' AND r.status='relay'
        AND m.user_id<>r.guesser_user_id AND r.turn_index=
        ((SELECT count(*) FROM public.game_members x WHERE x.room_id=r.id)+(SELECT count(*) FROM public.room_test_bots b WHERE b.room_id=r.id)-1))
     ))
   )
 );
$$;
REVOKE ALL ON FUNCTION public.room_realtime_access(text,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.room_realtime_access(text,text) TO authenticated;

DROP POLICY IF EXISTS "room drawers chat receive" ON realtime.messages;
CREATE POLICY "room drawers chat receive" ON realtime.messages FOR SELECT TO authenticated
USING (extension='broadcast' AND public.room_realtime_access((SELECT realtime.topic()),'chat'));
-- Chat writes now go through the authenticated server route, which assigns the sender ID.
DROP POLICY IF EXISTS "room drawers chat send" ON realtime.messages;

COMMIT;
