-- Run after 20261014_room_prompts_and_chat.sql in Supabase SQL Editor.
-- Room result reactions are ephemeral Realtime broadcasts, not saved history.
BEGIN;

CREATE TABLE IF NOT EXISTS public.room_reaction_cooldowns (
  room_id TEXT NOT NULL REFERENCES public.game_rooms(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.user_profiles(user_id) ON DELETE CASCADE,
  last_sent_at BIGINT NOT NULL,
  PRIMARY KEY(room_id,user_id)
);
ALTER TABLE public.room_reaction_cooldowns ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.room_reaction_access(topic text)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT (SELECT auth.uid()) IS NOT NULL AND EXISTS (
  SELECT 1 FROM public.game_members m JOIN public.game_rooms r ON r.id=m.room_id
  WHERE m.user_id=(SELECT auth.uid()) AND r.expires_at>(extract(epoch from now())*1000)::bigint
    AND r.status='finished' AND topic='ye-room-reactions:'||r.id||':'||r.round_id::text
    AND (r.test_mode AND r.host_user_id=m.user_id OR NOT r.test_mode AND
      (r.visibility='public' OR r.host_user_id=m.user_id OR EXISTS (
        SELECT 1 FROM public.friendships f WHERE f.user_low=LEAST(r.host_user_id,m.user_id)
          AND f.user_high=GREATEST(r.host_user_id,m.user_id) AND f.status='accepted')))
 );
$$;
REVOKE ALL ON FUNCTION public.room_reaction_access(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.room_reaction_access(text) TO authenticated;

DROP POLICY IF EXISTS "room result reactions receive" ON realtime.messages;
CREATE POLICY "room result reactions receive" ON realtime.messages FOR SELECT TO authenticated
USING (extension='broadcast' AND public.room_reaction_access((SELECT realtime.topic())));
-- No INSERT policy: only the authenticated application server publishes reactions.

COMMIT;
